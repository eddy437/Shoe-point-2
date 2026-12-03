import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { createDatabase } from '../server/db'

let db: ReturnType<typeof createDatabase>
let app: ReturnType<typeof createApp>

beforeEach(() => {
  db = createDatabase(':memory:')
  app = createApp(db)
})

afterEach(() => { if (db) db.close(); delete process.env.ADMIN_PASSWORD })

describe('order API', () => {
  it('reserves stock atomically and returns the same order for a repeated idempotency key', async () => {
    const client = request.agent(app)
    const csrf = await client.get('/api/csrf-token')
    const payload = {
      customerName: 'Demo Buyer', phone: '03001234567', email: '', address: '12 Main Street', city: 'Jhelum',
      province: 'Punjab', paymentMethod: 'cod', items: [{ productId: 'demo-001', size: '39', quantity: 1 }],
    }
    const first = await client.post('/api/orders').set('x-csrf-token', csrf.body.token).set('idempotency-key', 'fixture-001').send(payload)
    const duplicate = await client.post('/api/orders').set('x-csrf-token', csrf.body.token).set('idempotency-key', 'fixture-001').send(payload)
    expect(first.status).toBe(201)
    expect(duplicate.status).toBe(200)
    expect(duplicate.body.orderNumber).toBe(first.body.orderNumber)
    expect(db.prepare('SELECT stock FROM variants WHERE id = ?').get('demo-001-39')).toEqual({ stock: 1 })
    expect(db.prepare('SELECT COUNT(*) AS count FROM orders').get()).toEqual({ count: 1 })
    const tracking = await client.post('/api/orders/track').set('x-csrf-token', csrf.body.token).send({ orderNumber: first.body.orderNumber, phone: '03001234567' })
    expect(tracking.status).toBe(200)
    expect(tracking.body.status).toBe('Pending')
  })

  it('rejects invalid customer data and requests without a CSRF token', async () => {
    const client = request.agent(app)
    const csrf = await client.get('/api/csrf-token')
    const payload = { customerName: 'Buyer', phone: '123', address: '12 Main Street', city: 'Jhelum', province: 'Punjab', paymentMethod: 'cod', items: [{ productId: 'demo-001', size: '39', quantity: 1 }] }
    expect((await client.post('/api/orders').send(payload)).status).toBe(403)
    expect((await client.post('/api/orders').set('x-csrf-token', csrf.body.token).set('idempotency-key', 'invalid').send(payload)).status).toBe(400)
  })

  it('rejects stock overselling without creating an order', async () => {
    const client = request.agent(app)
    const csrf = await client.get('/api/csrf-token')
    const payload = {
      customerName: 'Demo Buyer', phone: '03001234567', address: '12 Main Street', city: 'Jhelum', province: 'Punjab',
      paymentMethod: 'cod', items: [{ productId: 'demo-001', size: '39', quantity: 3 }],
    }
    const response = await client.post('/api/orders').set('x-csrf-token', csrf.body.token).set('idempotency-key', 'oversell').send(payload)
    expect(response.status).toBe(409)
    expect(db.prepare('SELECT COUNT(*) AS count FROM orders').get()).toEqual({ count: 0 })
  })
})

describe('admin access', () => {
  it('protects reports and requires a password to sign in', async () => {
    expect((await request(app).get('/api/admin/reports/summary')).status).toBe(401)
    process.env.ADMIN_PASSWORD = 'test-secret'
    const client = request.agent(app)
    const csrf = await client.get('/api/admin/csrf-token')
    const response = await client.post('/api/admin/login').set('x-csrf-token', csrf.body.token).send({ password: 'test-secret' })
    expect(response.status).toBe(200)
    expect((await client.get('/api/admin/reports/summary')).status).toBe(200)
  })
})
