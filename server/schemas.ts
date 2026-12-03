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
  items: z.array(z.object({
    productId: z.string().min(1).max(80),
    size: z.string().min(1).max(30),
    quantity: z.number().int().min(1).max(20),
  })).min(1).max(30),
})

export const loginSchema = z.object({ password: z.string().min(1).max(200) })

export const orderStatusSchema = z.object({ status: z.enum(['Verified', 'Dispatched', 'Delivered', 'Cancelled', 'Returned']) })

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
