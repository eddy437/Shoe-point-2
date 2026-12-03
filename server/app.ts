import crypto from 'node:crypto'
import express, { type NextFunction, type Request, type Response } from 'express'
import session from 'express-session'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import type Database from 'better-sqlite3'
import { settings } from '../src/data/store.ts'
import { calculateProfit } from '../src/lib/money.ts'
import {
  expenseSchema,
  inventoryAdjustmentSchema,
  loginSchema,
  orderSchema,
  orderStatusSchema,
  paymentVerificationSchema,
  productSchema,
  settingsSchema,
  trackOrderSchema,
  validTransitions,
} from './schemas.ts'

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
  const recordAudit = db.prepare('INSERT INTO audit_log(action, entity_type, entity_id) VALUES(?, ?, ?)')
  const readSettings = () => {
    const stored = db.prepare('SELECT key, value FROM store_settings').all() as { key: string; value: string }[]
    const result: Record<string, unknown> = { ...settings }
    for (const row of stored) {
      try { result[row.key] = JSON.parse(row.value) as unknown }
      catch { result[row.key] = row.value }
    }
    return result
  }
  const productRows = (publishedOnly: boolean) => {
    const rows = db.prepare(`SELECT p.id, p.slug, p.name, p.name_ur, p.sku, p.department, p.category, p.type,
      p.price_paisa, p.cost_paisa, p.compare_at_paisa, p.description, p.image_url, p.image_2_url,
      p.description_ur, p.alt_text, p.colour, p.swatch, p.material, p.badge, p.status,
      v.size, v.stock
      FROM products p LEFT JOIN variants v ON v.product_id = p.id AND v.active = 1
      ${publishedOnly ? "WHERE p.status = 'published'" : ''}
      ORDER BY p.name, v.size`).all() as {
        id: string; slug: string; name: string; name_ur: string; sku: string; department: string; category: string; type: string
        price_paisa: number; cost_paisa: number; compare_at_paisa: number | null; description: string
        description_ur: string
        image_url: string; image_2_url: string | null; alt_text: string; colour: string; swatch: string
        material: string; badge: string | null; status: string; size: string | null; stock: number | null
      }[]
    const grouped = new Map<string, {
      id: string; slug: string; name: string; nameUr: string; sku: string; department: string; category: string; type: string
      price: number; cost: number; compareAt?: number; description: string; image: string; image2: string
      descriptionUr: string
      alt: string; colour: string; swatch: string; material: string; badge?: string; status: string
      sizes: string[]; stock: number
    }>()
    for (const row of rows) {
      const current = grouped.get(row.id) ?? {
        id: row.id, slug: row.slug, name: row.name, nameUr: row.name_ur, sku: row.sku, department: row.department,
        category: row.category, type: row.type, price: row.price_paisa / 100, cost: row.cost_paisa / 100,
        ...(row.compare_at_paisa === null ? {} : { compareAt: row.compare_at_paisa / 100 }),
        description: row.description, descriptionUr: row.description_ur, image: row.image_url, image2: row.image_2_url ?? row.image_url,
        alt: row.alt_text, colour: row.colour, swatch: row.swatch, material: row.material,
        ...(row.badge ? { badge: row.badge } : {}), status: row.status, sizes: [], stock: 0,
      }
      if (row.size) current.sizes.push(row.size)
      current.stock += row.stock ?? 0
      grouped.set(row.id, current)
    }
    return [...grouped.values()]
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
    const products = productRows(true).map(({ cost: _cost, ...product }) => product)
    res.json(products)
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
            WHERE p.id = ? AND v.size = ? AND v.active = 1 AND p.status = 'published'`).get(item.productId, item.size) as {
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
          (order_number, idempotency_key, customer_name, phone, email, address, city, province, notes, payment_method, subtotal_paisa, delivery_paisa, payment_status, payment_reference)
          VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          orderNumber, idempotencyKey, parsed.data.customerName, parsed.data.phone, parsed.data.email || null,
          parsed.data.address, parsed.data.city, parsed.data.province, parsed.data.notes ?? '', parsed.data.paymentMethod, subtotalPaisa, deliveryPaisa,
          parsed.data.paymentMethod === 'advance' ? 'pending' : 'cod_due', parsed.data.paymentReference || null,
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
    if (!parsed.success) return badRequest(res, 400, 'Enter a valid password')
    if (!process.env.ADMIN_PASSWORD) return badRequest(res, 503, 'Owner password is not configured. Set ADMIN_PASSWORD in the project-root .env file and restart the API.')
    if (!crypto.timingSafeEqual(digest(parsed.data.password), digest(process.env.ADMIN_PASSWORD))) return badRequest(res, 401, 'Invalid credentials')
    req.session.regenerate((error) => {
      if (error) return badRequest(res, 500, 'Sign-in failed')
      req.session.staff = true
      req.session.csrfToken = crypto.randomBytes(32).toString('hex')
      res.json({ ok: true, csrfToken: req.session.csrfToken })
    })
  })
  app.get('/api/admin/settings', requireStaff, (_req, res) => res.json(readSettings()))
  app.put('/api/admin/settings', requireStaff, requireCsrf, (req, res) => {
    const parsed = settingsSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Check the store settings and try again')
    const save = db.transaction(() => {
      const upsert = db.prepare('INSERT INTO store_settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      for (const [key, value] of Object.entries(parsed.data)) upsert.run(key, JSON.stringify(value))
      recordAudit.run('settings_updated', 'settings', 'store')
    })
    save()
    return res.json(readSettings())
  })

  app.get('/api/admin/products', requireStaff, (_req, res) => res.json(productRows(false)))
  app.post('/api/admin/products', requireStaff, requireCsrf, (req, res) => {
    const parsed = productSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Check product details, variants, and prices')
    try {
      const product = parsed.data
      const id = crypto.randomUUID()
      const save = db.transaction(() => {
        db.prepare(`INSERT INTO products(id, slug, name, name_ur, sku, department, category, type, price_paisa, cost_paisa,
          compare_at_paisa, description, description_ur, image_url, image_2_url, alt_text, colour, swatch, material, status, badge)
          VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          id, product.slug, product.name, product.nameUr, product.sku, product.department, product.category, product.type,
          product.price * 100, product.cost * 100, product.compareAt ? product.compareAt * 100 : null,
          product.description, product.descriptionUr, product.image, product.image2 ?? product.image, product.alt, product.colour,
          product.swatch, product.material, product.status, product.badge ?? null,
        )
        const variant = db.prepare(`INSERT INTO variants(id, product_id, size, colour, stock, low_stock_threshold, active)
          VALUES(?, ?, ?, ?, ?, 3, 1)`)
        product.sizes.forEach((size, index) => variant.run(crypto.randomUUID(), id, size, product.colour, product.stocks[index]))
        recordAudit.run('product_created', 'product', id)
      })
      save()
      return res.status(201).json({ id })
    } catch (error) {
      return badRequest(res, 409, error instanceof Error && error.message.includes('UNIQUE') ? 'Product slug or SKU already exists' : 'Could not save product')
    }
  })
  app.put('/api/admin/products/:id', requireStaff, requireCsrf, (req, res) => {
    const parsed = productSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Check product details, variants, and prices')
    try {
      const product = parsed.data
      const save = db.transaction(() => {
        const updated = db.prepare(`UPDATE products SET slug = ?, name = ?, name_ur = ?, sku = ?, department = ?, category = ?, type = ?,
          price_paisa = ?, cost_paisa = ?, compare_at_paisa = ?, description = ?, description_ur = ?, image_url = ?, image_2_url = ?,
          alt_text = ?, colour = ?, swatch = ?, material = ?, status = ?, badge = ? WHERE id = ?`).run(
          product.slug, product.name, product.nameUr, product.sku, product.department, product.category, product.type,
          product.price * 100, product.cost * 100, product.compareAt ? product.compareAt * 100 : null,
          product.description, product.descriptionUr, product.image, product.image2 ?? product.image, product.alt, product.colour,
          product.swatch, product.material, product.status, product.badge ?? null, req.params.id,
        )
        if (updated.changes !== 1) throw new Error('Product not found')
        db.prepare('UPDATE variants SET active = 0 WHERE product_id = ?').run(req.params.id)
        const variant = db.prepare(`INSERT INTO variants(id, product_id, size, colour, stock, low_stock_threshold, active)
          VALUES(?, ?, ?, ?, ?, 3, 1)
          ON CONFLICT(product_id, size, colour) DO UPDATE SET stock = excluded.stock, active = 1`).run
        product.sizes.forEach((size, index) => variant(crypto.randomUUID(), req.params.id, size, product.colour, product.stocks[index]))
        recordAudit.run('product_updated', 'product', req.params.id)
      })
      save()
      return res.json({ ok: true })
    } catch (error) {
      return badRequest(res, 409, error instanceof Error && error.message.includes('UNIQUE') ? 'Product slug or SKU already exists' : error instanceof Error ? error.message : 'Could not update product')
    }
  })
  app.delete('/api/admin/products/:id', requireStaff, requireCsrf, (req, res) => {
    const result = db.prepare("UPDATE products SET status = 'archived' WHERE id = ? AND status != 'archived'").run(req.params.id)
    if (result.changes !== 1) return badRequest(res, 404, 'Product not found')
    recordAudit.run('product_archived', 'product', req.params.id)
    return res.json({ ok: true })
  })

  app.get('/api/admin/inventory', requireStaff, (_req, res) => {
    const items = db.prepare(`SELECT v.id AS variantId, p.id AS productId, p.name, p.sku, v.size, v.colour, v.stock,
      v.low_stock_threshold AS lowStockThreshold
      FROM variants v JOIN products p ON p.id = v.product_id
      WHERE v.active = 1 AND p.status != 'archived' ORDER BY p.name, v.size`).all()
    res.json(items)
  })
  app.post('/api/admin/inventory/:variantId/adjustments', requireStaff, requireCsrf, (req, res) => {
    const parsed = inventoryAdjustmentSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Enter a valid stock adjustment and reason')
    try {
      const adjust = db.transaction(() => {
        const updated = db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ? AND stock + ? >= 0 AND active = 1')
          .run(parsed.data.delta, req.params.variantId, parsed.data.delta)
        if (updated.changes !== 1) throw new Error('Variant not found or adjustment would make stock negative')
        db.prepare('INSERT INTO inventory_adjustments(variant_id, delta, reason, note) VALUES(?, ?, ?, ?)')
          .run(req.params.variantId, parsed.data.delta, parsed.data.reason, parsed.data.note)
        recordAudit.run('inventory_adjusted', 'variant', req.params.variantId)
      })
      adjust()
      return res.json({ ok: true })
    } catch (error) { return badRequest(res, 409, error instanceof Error ? error.message : 'Inventory adjustment failed') }
  })
  app.get('/api/admin/inventory/history', requireStaff, (_req, res) => {
    const rows = db.prepare(`SELECT a.id, p.name, p.sku, v.size, a.delta, a.reason, a.note, a.created_at AS createdAt
      FROM inventory_adjustments a JOIN variants v ON v.id = a.variant_id
      JOIN products p ON p.id = v.product_id ORDER BY a.id DESC LIMIT 200`).all()
    res.json(rows)
  })

  app.get('/api/admin/expenses', requireStaff, (_req, res) => {
    res.json(db.prepare(`SELECT id, category, amount_paisa / 100.0 AS amount, description, occurred_on AS occurredOn
      FROM expenses ORDER BY occurred_on DESC, id DESC LIMIT 300`).all())
  })
  app.post('/api/admin/expenses', requireStaff, requireCsrf, (req, res) => {
    const parsed = expenseSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Check the expense details and try again')
    const result = db.prepare('INSERT INTO expenses(category, amount_paisa, description, occurred_on) VALUES(?, ?, ?, ?)')
      .run(parsed.data.category, parsed.data.amount * 100, parsed.data.description, parsed.data.occurredOn)
    recordAudit.run('expense_created', 'expense', String(result.lastInsertRowid))
    return res.status(201).json({ id: result.lastInsertRowid })
  })

  app.get('/api/admin/orders/:id', requireStaff, (req, res) => {
    const order = db.prepare(`SELECT id, order_number AS orderNumber, customer_name AS customerName, phone, email, address,
      city, province, notes, status, payment_method AS paymentMethod, payment_status AS paymentStatus,
      payment_reference AS paymentReference, advance_paid_paisa / 100.0 AS advancePaid,
      subtotal_paisa / 100.0 AS subtotal, delivery_paisa / 100.0 AS delivery,
      created_at AS createdAt FROM orders WHERE id = ?`).get(req.params.id)
    if (!order) return badRequest(res, 404, 'Order not found')
    const items = db.prepare(`SELECT product_name AS name, sku, size, quantity, unit_price_paisa / 100.0 AS unitPrice,
      unit_cost_paisa / 100.0 AS unitCost FROM order_items WHERE order_id = ?`).all(req.params.id)
    return res.json({ ...order as object, items })
  })
  app.post('/api/admin/orders/:id/payment', requireStaff, requireCsrf, (req, res) => {
    const parsed = paymentVerificationSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Invalid payment verification details')
    const order = db.prepare('SELECT payment_method AS paymentMethod FROM orders WHERE id = ?').get(req.params.id) as { paymentMethod: string } | undefined
    if (!order) return badRequest(res, 404, 'Order not found')
    if (order.paymentMethod !== 'advance') return badRequest(res, 409, 'Only advance payments require verification')
    const status = parsed.data.status
    const reference = parsed.data.reference?.trim()
    const savedSettings = readSettings()
    const advanceAmount = typeof savedSettings.advanceAmount === 'number' ? savedSettings.advanceAmount : settings.advanceAmount
    db.prepare(`UPDATE orders SET payment_status = ?, payment_reference = COALESCE(?, payment_reference),
      advance_paid_paisa = ? WHERE id = ?`).run(status, reference || null, status === 'verified' ? advanceAmount * 100 : 0, req.params.id)
    recordAudit.run(`payment_${status}`, 'order', req.params.id)
    return res.json({ ok: true, paymentStatus: status })
  })

  app.post('/api/admin/logout', requireStaff, requireCsrf, (req, res) => req.session.destroy((error) => error ? badRequest(res, 500, 'Sign-out failed') : res.clearCookie('shoe_point_session').json({ ok: true })))
  app.get('/api/admin/reports/summary', requireStaff, (req, res) => {
    const from = typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : '0001-01-01'
    const to = typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : '9999-12-31'
    const totals = db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN subtotal_paisa ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN delivery_cost_paisa ELSE 0 END), 0) AS delivery_cost,
      COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN discounts_paisa ELSE 0 END), 0) AS discounts,
      COUNT(CASE WHEN status NOT IN ('Cancelled', 'Returned') THEN 1 END) AS orders
      FROM orders WHERE date(created_at) BETWEEN ? AND ?`).get(from, to) as { revenue: number; delivery_cost: number; discounts: number; orders: number }
    const costs = db.prepare(`SELECT COALESCE(SUM(oi.quantity * oi.unit_cost_paisa), 0) AS cost
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE o.status NOT IN ('Cancelled', 'Returned') AND date(o.created_at) BETWEEN ? AND ?`).get(from, to) as { cost: number }
    const expenseTotals = db.prepare('SELECT COALESCE(SUM(amount_paisa), 0) AS total FROM expenses WHERE occurred_on BETWEEN ? AND ?').get(from, to) as { total: number }
    const report = calculateProfit({
      revenue: totals.revenue,
      costOfGoods: costs.cost,
      discounts: totals.discounts,
      deliveryCost: totals.delivery_cost,
      expenses: expenseTotals.total,
    })
    res.json({ ...report, orders: totals.orders, revenue: totals.revenue / 100, grossProfit: report.grossProfit / 100, netProfit: report.netProfit / 100, expenses: expenseTotals.total / 100, margin: report.margin })
  })
  app.get('/api/admin/orders', requireStaff, (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : ''
    const search = typeof req.query.search === 'string' ? `%${req.query.search.slice(0, 100)}%` : ''
    const orders = db.prepare(`SELECT id, order_number AS orderNumber, customer_name AS customerName, phone, city, status,
      payment_method AS paymentMethod, payment_status AS paymentStatus, payment_reference AS paymentReference,
      subtotal_paisa / 100.0 AS subtotal, created_at AS createdAt
      FROM orders WHERE (? = '' OR status = ?) AND (? = '' OR order_number LIKE ? OR customer_name LIKE ? OR phone LIKE ? OR city LIKE ?)
      ORDER BY id DESC LIMIT 300`).all(status, status, search, search, search, search, search)
    res.json(orders)
  })
  app.patch('/api/admin/orders/:id/status', requireStaff, requireCsrf, (req, res) => {
    const parsed = orderStatusSchema.safeParse(req.body)
    if (!parsed.success) return badRequest(res, 400, 'Invalid order status')
    try {
      const update = db.transaction(() => {
        const order = db.prepare('SELECT status, payment_method AS paymentMethod, payment_status AS paymentStatus FROM orders WHERE id = ?').get(req.params.id) as { status: string; paymentMethod: string; paymentStatus: string } | undefined
        if (!order) throw new Error('Order not found')
        if (!validTransitions[order.status]?.includes(parsed.data.status)) throw new Error('That order status change is not allowed')
        if (order.paymentMethod === 'advance' && ['Verified', 'Dispatched', 'Delivered'].includes(parsed.data.status) && order.paymentStatus !== 'verified') {
          throw new Error('Verify the advance payment before confirming or dispatching this order')
        }
        const changed = db.prepare('UPDATE orders SET status = ? WHERE id = ? AND status = ?').run(parsed.data.status, req.params.id, order.status)
        if (changed.changes !== 1) throw new Error('Order status changed concurrently; refresh and try again')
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
