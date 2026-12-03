export type Product = {
  id: string
  status?: 'draft' | 'published' | 'archived'
  cost?: number
  slug: string
  name: string
  nameUr?: string
  department: string
  category: string
  type: string
  sku: string
  price: number
  compareAt?: number
  badge?: string
  image: string
  image2: string
  alt: string
  description: string
  descriptionUr?: string
  colour: string
  swatch: string
  material: string
  sizes: string[]
  stocks?: number[]
  stock: number
}

export const settings = {
  announcement: 'A little something extra: complimentary delivery on orders over Rs. 5,000',
  address: 'Shandar Chowk, Jhelum, Punjab, Pakistan',
  phone: '+92 300 0000000',
  whatsapp: '923000000000',
  hours: 'Opening hours — please confirm with the store',
  freeDeliveryThreshold: 5000,
  deliveryFee: 250,
  advanceAmount: 1000,
  mapUrl: 'https://maps.google.com/?q=Shandar+Chowk,+Jhelum,+Pakistan',
  mapEmbed: 'https://maps.google.com/maps?q=Shandar%20Chowk%2C%20Jhelum%2C%20Pakistan&t=&z=14&ie=UTF8&iwloc=&output=embed',
  socials: { instagram: '', facebook: '' },
}

const image = (id: string, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=82`

export const categories = [
  { name: 'Shoes', slug: 'shoes', image: image('photo-1542291026-7eec264c27ff', 800) },
  { name: 'Men', slug: 'men', image: image('photo-1520256862855-398228c41684', 800) },
  { name: 'Women', slug: 'women', image: image('photo-1543163521-1bf539c55dd', 800) },
  { name: 'Shoe care', slug: 'shoe-care', image: image('photo-1514989940723-e8e51635b782', 800) },
  { name: 'Socks', slug: 'socks', image: image('photo-1582966772680-860e372bb558', 800) },
  { name: 'Watches', slug: 'watches', image: image('photo-1524592094714-0f0654e20314', 800) },
]

export const products: Product[] = [
  {
    id: 'demo-001', slug: 'everyday-runner', name: 'Everyday Runner', nameUr: 'روزمرہ رنر', department: 'Men', category: 'Sneakers', type: 'Shoes', sku: 'SP-DEMO-001',
    price: 6490, compareAt: 7990, badge: 'DEMO · SALE', image: image('photo-1542291026-7eec264c27ff'), image2: image('photo-1542291026-7eec264c27ff', 1100),
    alt: 'Red everyday running sneaker, placeholder product image', description: 'Demo placeholder product. Replace this description, image, price and inventory before publishing your live catalog.', descriptionUr: 'ڈیمو پروڈکٹ۔ شائع کرنے سے پہلے تفصیل، تصویر، قیمت اور اسٹاک تبدیل کریں۔',
    colour: 'Red / White', swatch: '#c92d36', material: 'Synthetic textile', sizes: ['39', '40', '41', '42', '43', '44'], stock: 12,
  },
  {
    id: 'demo-002', slug: 'city-leather-loafer', name: 'City Leather Loafer', nameUr: 'سٹی لیدر لوفر', department: 'Men', category: 'Loafers', type: 'Shoes', sku: 'SP-DEMO-002',
    price: 8490, badge: 'DEMO', image: image('photo-1533867617858-e7b97e060509'), image2: image('photo-1614252235316-8c857d38b5f4'),
    alt: 'Leather loafer, placeholder product image', description: 'Demo placeholder product. Update product details and confirm stock, material and pricing before publishing.', descriptionUr: 'ڈیمو پروڈکٹ۔ شائع کرنے سے پہلے پروڈکٹ کی تفصیل، اسٹاک، مواد اور قیمت کی تصدیق کریں۔',
    colour: 'Black', swatch: '#171717', material: 'Synthetic leather', sizes: ['39', '40', '41', '42', '43', '44'], stock: 7,
  },
  {
    id: 'demo-003', slug: 'weekend-low-top', name: 'Weekend Low Top', nameUr: 'ویک اینڈ لو ٹاپ', department: 'Women', category: 'Sneakers', type: 'Shoes', sku: 'SP-DEMO-003',
    price: 5990, badge: 'DEMO · NEW', image: image('photo-1525966222134-fcfa99b8ae77'), image2: image('photo-1495555961986-6d4c1ecb7be3'),
    alt: 'Low top canvas sneaker, placeholder product image', description: 'Demo placeholder product. Replace all placeholder imagery and product copy with verified store content.', descriptionUr: 'ڈیمو پروڈکٹ۔ تمام عارضی تصاویر اور تفصیل کی جگہ تصدیق شدہ معلومات شامل کریں۔',
    colour: 'Ivory', swatch: '#eee8d8', material: 'Canvas upper', sizes: ['36', '37', '38', '39', '40', '41'], stock: 15,
  },
  {
    id: 'demo-004', slug: 'modern-strap-sandal', name: 'Modern Strap Sandal', nameUr: 'ماڈرن اسٹریپ سینڈل', department: 'Women', category: 'Sandals', type: 'Shoes', sku: 'SP-DEMO-004',
    price: 4290, compareAt: 5490, badge: 'DEMO · SALE', image: image('photo-1543163521-1bf539c55dd'), image2: image('photo-1562273138-f46be4ebdf33'),
    alt: 'Modern strap sandal, placeholder product image', description: 'Demo placeholder product. Replace with exact product material, care and size information.', descriptionUr: 'ڈیمو پروڈکٹ۔ درست مواد، دیکھ بھال اور سائز کی معلومات درج کریں۔',
    colour: 'Tan', swatch: '#a66f42', material: 'Synthetic upper', sizes: ['36', '37', '38', '39', '40', '41'], stock: 4,
  },
  {
    id: 'demo-005', slug: 'classic-chelsea-boot', name: 'Classic Chelsea Boot', nameUr: 'کلاسک چیلسی بوٹ', department: 'Men', category: 'Chelsea boots', type: 'Shoes', sku: 'SP-DEMO-005',
    price: 9990, badge: 'DEMO', image: image('photo-1608256246200-53e635b5b65f'), image2: image('photo-1608256246200-53e635b5b65f', 1100),
    alt: 'Classic boot, placeholder product image', description: 'Demo placeholder product. Confirm the available sizes and all product specifications before launch.', descriptionUr: 'ڈیمو پروڈکٹ۔ شائع کرنے سے پہلے دستیاب سائز اور تمام تفصیلات کی تصدیق کریں۔',
    colour: 'Brown', swatch: '#66442f', material: 'Synthetic leather', sizes: ['39', '40', '41', '42', '43', '44'], stock: 0,
  },
  {
    id: 'demo-006', slug: 'everyday-tote', name: 'Everyday Tote', nameUr: 'روزمرہ ٹوٹ بیگ', department: 'Women', category: 'Accessories', type: 'Accessories', sku: 'SP-DEMO-006',
    price: 3590, badge: 'DEMO', image: image('photo-1544816155-12df9643f363'), image2: image('photo-1590874103328-eac38a683ce7'),
    alt: 'Everyday tote bag, placeholder product image', description: 'Demo placeholder accessory. Replace imagery, product copy and inventory with verified details.', descriptionUr: 'ڈیمو لوازمہ۔ تصدیق شدہ تصویر، تفصیل اور اسٹاک کی معلومات درج کریں۔',
    colour: 'Natural', swatch: '#c9ad8b', material: 'Woven textile', sizes: ['One size'], stock: 9,
  },
]
