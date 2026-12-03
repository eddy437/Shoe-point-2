import Database from 'better-sqlite3'
import { readFileSync } from 'node:fs'
import { categories, products } from '../src/data/store.ts'

export function createDatabase(path = process.env.DATABASE_PATH ?? './data/shoe-point.sqlite'): Database.Database {
  const db = new Database(path)
  db.pragma('foreign_keys = ON')
  db.pragma('journal_mode = WAL')
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)')
  for (const migration of ['001_initial.sql', '002_admin_operations.sql', '003_urdu_product_content.sql']) {
    const applied = db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(migration)
    if (applied) continue
    const apply = db.transaction(() => {
      db.exec(readFileSync(new URL(`../migrations/${migration}`, import.meta.url), 'utf8'))
      db.prepare('INSERT INTO schema_migrations(name) VALUES(?)').run(migration)
    })
    apply()
  }
  seedDatabase(db)
  return db
}

export function seedDatabase(db: Database.Database): void {
  const addCategory = db.prepare('INSERT OR IGNORE INTO categories(id, slug, name, image_url, sort_order) VALUES(?, ?, ?, ?, ?)')
  categories.forEach((category, index) => addCategory.run(category.slug, category.slug, category.name, category.image, index))
  const addProduct = db.prepare(`INSERT OR IGNORE INTO products
    (id, slug, name, name_ur, sku, department, category, type, price_paisa, cost_paisa, compare_at_paisa,
     description, description_ur, image_url, image_2_url, alt_text, colour, swatch, material, status, badge)
    VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`)
  const addVariant = db.prepare('INSERT OR IGNORE INTO variants(id, product_id, size, colour, stock, low_stock_threshold) VALUES(?, ?, ?, ?, ?, 3)')
  const repairOldDemoMetadata = db.prepare(`UPDATE products SET type = ?, compare_at_paisa = ?, image_2_url = ?, alt_text = ?,
    colour = ?, swatch = ?, material = ?, badge = ?
    WHERE id = ? AND type = 'Shoes' AND image_2_url IS NULL AND alt_text = ''
      AND colour = 'Default' AND material = 'Not specified' AND badge IS NULL AND compare_at_paisa IS NULL`)
  const seedUrduName = db.prepare("UPDATE products SET name_ur = ? WHERE id = ? AND name_ur = ''")
  const seedUrduDescription = db.prepare("UPDATE products SET description_ur = ? WHERE id = ? AND description_ur = ''")
  for (const product of products) {
    addProduct.run(
      product.id, product.slug, product.name, product.nameUr ?? '', product.sku, product.department, product.category, product.type,
      product.price * 100, 0, product.compareAt ? product.compareAt * 100 : null, product.description, product.descriptionUr ?? '',
      product.image, product.image2, product.alt, product.colour, product.swatch, product.material, product.badge ?? null,
    )
    if (product.nameUr) seedUrduName.run(product.nameUr, product.id)
    if (product.descriptionUr) seedUrduDescription.run(product.descriptionUr, product.id)
    repairOldDemoMetadata.run(
      product.type, product.compareAt ? product.compareAt * 100 : null, product.image2, product.alt,
      product.colour, product.swatch, product.material, product.badge ?? null, product.id,
    )
    product.sizes.forEach((size, index) => {
      const baseStock = Math.floor(product.stock / product.sizes.length)
      const remainder = product.stock % product.sizes.length
      addVariant.run(`${product.id}-${size}`, product.id, size, product.colour, baseStock + (index < remainder ? 1 : 0))
    })
  }
}
