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
  it('does not expose product cost prices through the public catalog', async () => {
    const response = await request(app).get('/api/products').expect(200)
    expect(response.body.length).toBeGreaterThan(0)
    expect(response.body[0]).not.toHaveProperty('cost')
  })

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
  it('explains missing configuration and rejects an incorrect password', async () => {
    expect((await request(app).get('/api/admin/reports/summary')).status).toBe(401)
    const client = request.agent(app)
    const csrf = await client.get('/api/admin/csrf-token')
    const notConfigured = await client.post('/api/admin/login').set('x-csrf-token', csrf.body.token).send({ password: 'anything' })
    expect(notConfigured.status).toBe(503)
    expect(notConfigured.body.error).toContain('.env file')

    process.env.ADMIN_PASSWORD = 'test-secret'
    const invalid = await client.post('/api/admin/login').set('x-csrf-token', csrf.body.token).send({ password: 'wrong-password' })
    expect(invalid.status).toBe(401)
    expect(invalid.body.error).toBe('Invalid credentials')

    const response = await client.post('/api/admin/login').set('x-csrf-token', csrf.body.token).send({ password: 'test-secret' })
    expect(response.status).toBe(200)
    expect((await client.get('/api/admin/reports/summary')).status).toBe(200)
  })

  it('supports product management, inventory adjustments, expenses, and settings', async () => {
    process.env.ADMIN_PASSWORD = 'test-secret'
    const client = request.agent(app)
    let csrf = await client.get('/api/admin/csrf-token')
    await client.post('/api/admin/login').set('x-csrf-token', csrf.body.token).send({ password: 'test-secret' }).expect(200)
    csrf = await client.get('/api/admin/csrf-token')
    const product = {
      name: 'Test Product', nameUr: 'آزمائشی پروڈکٹ', slug: 'test-product', sku: 'SP-TEST-001', department: 'Men', category: 'Sneakers',
      type: 'Shoes', price: 5000, cost: 2000, description: 'Test description', descriptionUr: 'آزمائشی تفصیل', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff',
      alt: 'Test shoe image', colour: 'Black', swatch: '#111111', material: 'Leather',
      sizes: ['40', '41'], stocks: [2, 3], status: 'published',
    }
    const created = await client.post('/api/admin/products').set('x-csrf-token', csrf.body.token).send(product).expect(201)
    const publicProduct = (await request(app).get('/api/products').expect(200)).body.find((item: { id: string }) => item.id === created.body.id)
    expect(publicProduct.nameUr).toBe('آزمائشی پروڈکٹ')
    expect(publicProduct.descriptionUr).toBe('آزمائشی تفصیل')
    expect(publicProduct).not.toHaveProperty('cost')
    const inventory = await client.get('/api/admin/inventory').expect(200)
    const variant = inventory.body.find((item: { productId: string; size: string }) => item.productId === created.body.id && item.size === '40')
    expect(variant.stock).toBe(2)
    csrf = await client.get('/api/admin/csrf-token')
    await client.post(`/api/admin/inventory/${variant.variantId}/adjustments`).set('x-csrf-token', csrf.body.token).send({ delta: 4, reason: 'receive', note: 'Fixture receive' }).expect(200)
    const changedInventory = await client.get('/api/admin/inventory').expect(200)
    expect(changedInventory.body.find((item: { variantId: string }) => item.variantId === variant.variantId).stock).toBe(6)

    csrf = await client.get('/api/admin/csrf-token')
    await client.post('/api/admin/expenses').set('x-csrf-token', csrf.body.token).send({
      category: 'packaging', amount: 1250, description: 'Test expense', occurredOn: '2026-12-03',
    }).expect(201)
    const expenses = await client.get('/api/admin/expenses').expect(200)
    expect(expenses.body[0].amount).toBe(1250)

    csrf = await client.get('/api/admin/csrf-token')
    await client.put('/api/admin/settings').set('x-csrf-token', csrf.body.token).send({
      announcement: 'Test banner', address: 'Shandar Chowk, Jhelum', phone: '+923001234567',
      whatsapp: '923001234567', hours: 'Daily 10am–8pm', freeDeliveryThreshold: 6000,
      deliveryFee: 300, advanceAmount: 1200, mapUrl: 'https://maps.google.com/?q=Jhelum',
    }).expect(200)
    const savedSettings = await client.get('/api/admin/settings').expect(200)
    expect(savedSettings.body.announcement).toBe('Test banner')
    expect(savedSettings.body.advanceAmount).toBe(1200)
  })

  it('requires advance payment verification before order confirmation', async () => {
    const client = request.agent(app)
    const token = await client.get('/api/csrf-token')
    const response = await client.post('/api/orders').set('x-csrf-token', token.body.token).set('idempotency-key', 'advance-fixture').send({
      customerName: 'Demo Buyer', phone: '03001234567', address: '12 Main Street', city: 'Jhelum', province: 'Punjab',
      paymentMethod: 'advance', paymentReference: 'TXN-123456',
      items: [{ productId: 'demo-001', size: '40', quantity: 1 }],
    }).expect(201)

    process.env.ADMIN_PASSWORD = 'test-secret'
    const admin = request.agent(app)
    let csrf = await admin.get('/api/admin/csrf-token')
    await admin.post('/api/admin/login').set('x-csrf-token', csrf.body.token).send({ password: 'test-secret' }).expect(200)
    const orderId = db.prepare('SELECT id FROM orders WHERE order_number = ?').get(response.body.orderNumber) as { id: number }
    csrf = await admin.get('/api/admin/csrf-token')
    const blocked = await admin.patch(`/api/admin/orders/${orderId.id}/status`).set('x-csrf-token', csrf.body.token).send({ status: 'Verified' }).expect(409)
    expect(blocked.body.error).toContain('Verify the advance payment')
    await admin.post(`/api/admin/orders/${orderId.id}/payment`).set('x-csrf-token', csrf.body.token).send({ status: 'verified', reference: 'TXN-123456' }).expect(200)
    csrf = await admin.get('/api/admin/csrf-token')
    await admin.patch(`/api/admin/orders/${orderId.id}/status`).set('x-csrf-token', csrf.body.token).send({ status: 'Verified' }).expect(200)
    const detail = await admin.get(`/api/admin/orders/${orderId.id}`).expect(200)
    expect(detail.body.paymentStatus).toBe('verified')
    expect(detail.body.status).toBe('Verified')
  })
})
