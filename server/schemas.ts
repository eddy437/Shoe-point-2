import { z } from 'zod'

export const phoneSchema = z.string().regex(/^(?:\+92|0)3\d{9}$/, 'Enter a valid Pakistani mobile number')

export const orderSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone: phoneSchema,
  email: z.union([z.string().email().max(254), z.literal(''), z.null()]).optional(),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  province: z.string().trim().min(2).max(80),
  notes: z.union([z.string().max(1000), z.null()]).optional(),
  paymentMethod: z.enum(['cod', 'advance']),
  paymentReference: z.string().trim().max(100).optional(),
  items: z.array(z.object({
    productId: z.string().min(1).max(80),
    size: z.string().min(1).max(30),
    quantity: z.number().int().min(1).max(20),
  })).min(1).max(30),
})

export const loginSchema = z.object({ password: z.string().min(1).max(200) })

export const orderStatusSchema = z.object({ status: z.enum(['Verified', 'Dispatched', 'Delivered', 'Cancelled', 'Returned']) })

export const paymentVerificationSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reference: z.string().trim().max(100).optional(),
})

export const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nameUr: z.string().trim().max(120).default(''),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(140),
  sku: z.string().trim().min(2).max(60),
  department: z.string().trim().min(2).max(40),
  category: z.string().trim().min(2).max(60),
  type: z.string().trim().min(2).max(40),
  price: z.number().int().min(0).max(10000000),
  cost: z.number().int().min(0).max(10000000),
  compareAt: z.number().int().min(0).max(10000000).optional(),
  description: z.string().trim().min(2).max(2000),
  descriptionUr: z.string().trim().max(2000).default(''),
  image: z.string().url().max(1000),
  image2: z.string().url().max(1000).optional(),
  alt: z.string().trim().min(2).max(300),
  colour: z.string().trim().min(2).max(50),
  swatch: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  material: z.string().trim().min(2).max(100),
  badge: z.string().trim().max(40).optional(),
  sizes: z.array(z.string().trim().min(1).max(30)).min(1).max(20),
  stocks: z.array(z.number().int().min(0).max(100000)).min(1).max(20),
  status: z.enum(['draft', 'published', 'archived']),
}).refine((product) => product.sizes.length === product.stocks.length, 'Each size must have one stock quantity')

export const inventoryAdjustmentSchema = z.object({
  delta: z.number().int().min(-100000).max(100000).refine((value) => value !== 0),
  reason: z.enum(['receive', 'damage', 'correction']),
  note: z.string().trim().max(300).default(''),
})

export const expenseSchema = z.object({
  category: z.enum(['rent', 'ads', 'salaries', 'packaging', 'delivery', 'other']),
  amount: z.number().int().positive().max(10000000),
  description: z.string().trim().max(300).default(''),
  occurredOn: z.string().date(),
})

export const settingsSchema = z.object({
  announcement: z.string().trim().max(200),
  address: z.string().trim().max(200),
  phone: z.string().trim().max(40),
  whatsapp: z.string().trim().max(30),
  hours: z.string().trim().max(200),
  freeDeliveryThreshold: z.number().int().min(0).max(10000000),
  deliveryFee: z.number().int().min(0).max(1000000),
  advanceAmount: z.number().int().min(0).max(10000000),
  mapUrl: z.string().url().max(1000),
})

export const trackOrderSchema = z.object({
  orderNumber: z.string().regex(/^SP-[A-Fa-f0-9]{8}$/),
  phone: phoneSchema,
})

export const validTransitions: Record<string, string[]> = {
  Pending: ['Verified', 'Cancelled'],
  Verified: ['Dispatched', 'Cancelled'],
  Dispatched: ['Delivered', 'Returned'],
  Delivered: ['Returned'],
  Cancelled: [],
  Returned: [],
}
