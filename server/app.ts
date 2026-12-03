import crypto from 'node:crypto'
import express, { type NextFunction, type Request, type Response } from 'express'
import session from 'express-session'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import type Database from 'better-sqlite3'
import { settings } from '../src/data/store.ts'
import { calculateProfit } from '../src/lib/money.ts'
import { loginSchema, orderSchema, orderStatusSchema, trackOrderSchema, validTransitions } from './schemas.ts'

declare module 'express-session' {
  interface SessionData {
    csrfToken?: string
    staff?: boolean
  }
}

class SqliteSessionStore extends session.Store {
  constructor(private readonly db: Database.Database) { super() }
  get(sid: string, callback: (err: Error | null, session?: session.SessionData | null) => void): void {
    try {
      const row = this.db.prepare('SELECT sess, expires_at FROM sessions WHERE sid = ?').get(sid) as { sess: string; expires_at: number } | undefined
      if (!row) return callback(null, null)
      if (row.expires_at <= Date.now()) { this.destroy(sid, (err) => callback(err ?? null, null)); return }
      callback(null, JSON.parse(row.sess) as session.SessionData)
    } catch (error) { callback(error instanceof Error ? error : new Error('Session read failed')) }
  }
  set(sid: string, value: session.SessionData, callback?: (err?: Error | null) => void): void {
    try {
      const expiresAt = value.cookie.expires ? new Date(value.cookie.expires).getTime() : Date.now() + 86400000
      this.db.prepare('INSERT OR REPLACE INTO sessions(sid, sess, expires_at) VALUES(?, ?, ?)').run(sid, JSON.stringify(value), expiresAt)
      callback?.(null)
    } catch (error) { callback?.(error instanceof Error ? error : new Error('Session write failed')) }
  }
  destroy(sid: string, callback?: (err?: Error | null) => void): void {
    try { this.db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid); callback?.(null) }
    catch (error) { callback?.(error instanceof Error ? error : new Error('Session delete failed')) }
  }
  touch(sid: string, value: session.SessionData, callback?: (err?: Error | null) => void): void {
    try {
      const expiresAt = value.cookie.expires ? new Date(value.cookie.expires).getTime() : Date.now() + 86400000
      this.db.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?').run(expiresAt, sid)
      callback?.(null)
    } catch (error) { callback?.(error instanceof Error ? error : new Error('Session update failed')) }
  }
}

const badRequest = (res: Response, status: number, message: string) => res.status(status).json({ error: message })
const digest = (value: string) => crypto.createHash('sha256').update(value).digest()

export function createApp(db: Database.Database): express.Express {
  if (process.env.NODE_ENV === 'production' && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'development-only-change-before-deploy')) {
    throw new Error('SESSION_SECRET must be configured in production')
  }
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        scriptSrc: ["'self'"],
        frameSrc: ['https://maps.google.com', 'https://www.google.com'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: null,
      },
    },
  }))
  app.use(express.json({ limit: '100kb' }))
  app.use(session({
    name: 'shoe_point_session',
    secret: process.env.SESSION_SECRET ?? 'development-only-change-before-deploy',
    store: new SqliteSessionStore(db),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 },
  }))

  const orderLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false })
  const trackLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 6, standardHeaders: 'draft-8', legacyHeaders: false })
  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false })
  const requireCsrf = (req: Request, res: Response, next: NextFunction) => {
    const token = req.get('x-csrf-token')
    if (!token || !req.session.csrfToken || token !== req.session.csrfToken) return badRequest(res, 403, 'Invalid request token')
    next()
  }
  const requireStaff = (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.staff) return badRequest(res, 401, 'Staff sign-in required')
    next()
  }

  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.get('/api/csrf-token', (req, res) => {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex')
    res.json({ token: req.session.csrfToken })
  })
  app.get('/api/categories', (_req, res) => {
    const rows = db.prepare('SELECT id, slug, name, image_url AS image FROM categories ORDER BY sort_order').all()
    res.json(rows)
  })
  app.get('/api/products', (_req, res) => {
    const rows = db.prepare(`SELECT id, slug, name, sku, department, category, price_paisa AS price, description, image_url AS image
      FROM products WHERE status = 'published' ORDER BY name`).all()
    res.json(rows)
  })
  app.post('/api/orders', orderLimiter, requireCsrf, (req, res) => {
    const parsed = orderSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Please check the order details and try again')
    const idempotencyKey = req.get('idempotency-key')
    if (!idempotencyKey || idempotencyKey.length > 100) return badRequest(res, 400, 'A valid order request key is required')
    const existing = db.prepare('SELECT order_number FROM orders WHERE idempotency_key = ?').get(idempotencyKey) as { order_number: string } | undefined
    if (existing) return res.status(200).json({ orderNumber: existing.order_number })

    try {
      const createOrder = db.transaction(() => {
        const duplicate = db.prepare('SELECT order_number FROM orders WHERE idempotency_key = ?').get(idempotencyKey) as { order_number: string } | undefined
        if (duplicate) return duplicate.order_number
        const orderNumber = `SP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
        let subtotalPaisa = 0
        const snapshots: { id: string; name: string; sku: string; size: string; quantity: number; price: number; cost: number }[] = []
        for (const item of parsed.data.items) {
          const product = db.prepare(`SELECT p.id, p.name, p.sku, p.price_paisa, p.cost_paisa, v.id AS variant_id, v.stock
            FROM products p JOIN variants v ON v.product_id = p.id
            WHERE p.id = ? AND v.size = ? AND p.status = 'published'`).get(item.productId, item.size) as {
              id: string; name: string; sku: string; price_paisa: number; cost_paisa: number; variant_id: string; stock: number
            } | undefined
          if (!product) throw new Error('Product or size is not available')
          const changed = db.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?').run(item.quantity, product.variant_id, item.quantity)
          if (changed.changes !== 1) throw new Error('One or more items no longer have enough stock')
          subtotalPaisa += product.price_paisa * item.quantity
          snapshots.push({ id: product.id, name: product.name, sku: product.sku, size: item.size, quantity: item.quantity, price: product.price_paisa, cost: product.cost_paisa })
        }
        const deliveryPaisa = subtotalPaisa >= settings.freeDeliveryThreshold * 100 ? 0 : settings.deliveryFee * 100
        const created = db.prepare(`INSERT INTO orders
          (order_number, idempotency_key, customer_name, phone, email, address, city, province, notes, payment_method, subtotal_paisa, delivery_paisa)
          VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          orderNumber, idempotencyKey, parsed.data.customerName, parsed.data.phone, parsed.data.email || null,
          parsed.data.address, parsed.data.city, parsed.data.province, parsed.data.notes ?? '', parsed.data.paymentMethod, subtotalPaisa, deliveryPaisa,
        )
        const addLine = db.prepare(`INSERT INTO order_items
          (order_id, product_id, product_name, sku, size, quantity, unit_price_paisa, unit_cost_paisa)
          VALUES(?, ?, ?, ?, ?, ?, ?, ?)`)
        snapshots.forEach((line) => addLine.run(created.lastInsertRowid, line.id, line.name, line.sku, line.size, line.quantity, line.price, line.cost))
        db.prepare('INSERT INTO audit_log(action, entity_type, entity_id) VALUES(?, ?, ?)').run('order_created', 'order', String(created.lastInsertRowid))
        return orderNumber
      })
      return res.status(201).json({ orderNumber: createOrder() })
    } catch (error) {
      return badRequest(res, 409, error instanceof Error ? error.message : 'The order could not be completed')
    }
  })
  app.post('/api/orders/track', trackLimiter, requireCsrf, (req, res) => {
    const parsed = trackOrderSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Enter a valid order reference and phone number')
    const order = db.prepare(`SELECT status, created_at AS createdAt FROM orders
      WHERE order_number = ? AND phone = ?`).get(parsed.data.orderNumber, parsed.data.phone) as { status: string; createdAt: string } | undefined
    if (!order) return badRequest(res, 404, 'We could not find an order matching those details')
    return res.json(order)
  })

  app.get('/api/admin/csrf-token', (req, res) => {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex')
    res.json({ token: req.session.csrfToken })
  })
  app.post('/api/admin/login', loginLimiter, requireCsrf, (req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success || !process.env.ADMIN_PASSWORD) return badRequest(res, 401, 'Invalid credentials')
    if (!crypto.timingSafeEqual(digest(parsed.data.password), digest(process.env.ADMIN_PASSWORD))) return badRequest(res, 401, 'Invalid credentials')
    req.session.regenerate((error) => {
      if (error) return badRequest(res, 500, 'Sign-in failed')
      req.session.staff = true
      req.session.csrfToken = crypto.randomBytes(32).toString('hex')
      res.json({ ok: true, csrfToken: req.session.csrfToken })
    })
  })
  app.post('/api/admin/logout', requireStaff, requireCsrf, (req, res) => req.session.destroy((error) => error ? badRequest(res, 500, 'Sign-out failed') : res.clearCookie('shoe_point_session').json({ ok: true })))
  app.get('/api/admin/reports/summary', requireStaff, (_req, res) => {
    const totals = db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN subtotal_paisa ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN delivery_cost_paisa ELSE 0 END), 0) AS delivery_cost,
      COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN discounts_paisa ELSE 0 END), 0) AS discounts,
      COUNT(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN 1 END) AS orders
      FROM orders`).get() as { revenue: number; delivery_cost: number; discounts: number; orders: number }
    const costs = db.prepare(`SELECT COALESCE(SUM(oi.quantity * oi.unit_cost_paisa), 0) AS cost
      FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status NOT IN ('Cancelled', 'Returned')`).get() as { cost: number }
    const expenseTotals = db.prepare('SELECT COALESCE(SUM(amount_paisa), 0) AS total FROM expenses').get() as { total: number }
    const report = calculateProfit({
      revenue: totals.revenue,
      costOfGoods: costs.cost,
      discounts: totals.discounts,
      deliveryCost: totals.delivery_cost,
      expenses: expenseTotals.total,
    })
    res.json({ ...report, orders: totals.orders, revenue: totals.revenue / 100, grossProfit: report.grossProfit / 100, netProfit: report.netProfit / 100, expenses: expenseTotals.total / 100, margin: report.margin })
  })
  app.get('/api/admin/orders', requireStaff, (_req, res) => {
    const orders = db.prepare(`SELECT id, order_number AS orderNumber, customer_name AS customerName, city, status,
      payment_method AS paymentMethod, subtotal_paisa / 100.0 AS subtotal, created_at AS createdAt
      FROM orders ORDER BY id DESC LIMIT 100`).all()
    res.json(orders)
  })
  app.patch('/api/admin/orders/:id/status', requireStaff, requireCsrf, (req, res) => {
    const parsed = orderStatusSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Invalid order status')
    try {
      const update = db.transaction(() => {
        const order = db.prepare('SELECT status FROM orders WHERE id = ?').get(req.params.id) as { status: string } | undefined
        if (!order) throw new Error('Order not found')
        if (!validTransitions[order.status]?.includes(parsed.data.status)) throw new Error('That order status change is not allowed')
        db.prepare('UPDATE orders SET status = ? WHERE id = ? AND status = ?').run(parsed.data.status, req.params.id, order.status)
        db.prepare('INSERT INTO audit_log(action, entity_type, entity_id) VALUES(?, ?, ?)').run(`status_${parsed.data.status.toLowerCase()}`, 'order', req.params.id)
      })
      update()
      return res.json({ ok: true })
    } catch (error) { return badRequest(res, 409, error instanceof Error ? error.message : 'Status change failed') }
  })
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Request failed:', err.name)
    res.status(500).json({ error: 'An unexpected error occurred' })
  })
  return app
}
