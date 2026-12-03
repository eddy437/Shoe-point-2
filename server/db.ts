import Database from 'better-sqlite3'
import { readFileSync } from 'node:fs'
import { categories, products } from '../src/data/store.ts'

export function createDatabase(path = process.env.DATABASE_PATH ?? './data/shoe-point.sqlite'): Database.Database {
  const db = new Database(path)
  db.pragma('foreign_keys = ON')
  db.pragma('journal_mode = WAL')
  db.exec(readFileSync(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8'))
  seedDatabase(db)
  return db
}

export function seedDatabase(db: Database.Database): void {
  const addCategory = db.prepare('INSERT OR IGNORE INTO categories(id, slug, name, image_url, sort_order) VALUES(?, ?, ?, ?, ?)')
  categories.forEach((category, index) => addCategory.run(category.slug, category.slug, category.name, category.image, index))
  const addProduct = db.prepare(`INSERT OR IGNORE INTO products
    (id, slug, name, sku, department, category, price_paisa, cost_paisa, description, image_url, status)
    VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`)
  const addVariant = db.prepare('INSERT OR IGNORE INTO variants(id, product_id, size, colour, stock, low_stock_threshold) VALUES(?, ?, ?, ?, ?, 3)')
  for (const product of products) {
    addProduct.run(product.id, product.slug, product.name, product.sku, product.department, product.category, product.price * 100, 0, product.description, product.image)
    for (const size of product.sizes) addVariant.run(`${product.id}-${size}`, product.id, size, product.colour, Math.ceil(product.stock / product.sizes.length))
  }
}
