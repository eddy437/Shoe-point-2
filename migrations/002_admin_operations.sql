ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'cod_due'
  CHECK (payment_status IN ('cod_due', 'pending', 'verified', 'rejected'));
ALTER TABLE orders ADD COLUMN payment_reference TEXT;
ALTER TABLE orders ADD COLUMN advance_paid_paisa INTEGER NOT NULL DEFAULT 0 CHECK (advance_paid_paisa >= 0);
ALTER TABLE variants ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1));
ALTER TABLE products ADD COLUMN type TEXT NOT NULL DEFAULT 'Shoes';
ALTER TABLE products ADD COLUMN compare_at_paisa INTEGER;
ALTER TABLE products ADD COLUMN image_2_url TEXT;
ALTER TABLE products ADD COLUMN alt_text TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN colour TEXT NOT NULL DEFAULT 'Default';
ALTER TABLE products ADD COLUMN swatch TEXT NOT NULL DEFAULT '#777777';
ALTER TABLE products ADD COLUMN material TEXT NOT NULL DEFAULT 'Not specified';
ALTER TABLE products ADD COLUMN badge TEXT;

UPDATE orders SET payment_status = CASE
  WHEN payment_method = 'advance' THEN 'pending'
  ELSE 'cod_due'
END;

CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory_adjustments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  variant_id TEXT NOT NULL REFERENCES variants(id),
  delta INTEGER NOT NULL CHECK (delta <> 0),
  reason TEXT NOT NULL CHECK (reason IN ('receive', 'damage', 'correction')),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders(created_at);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);
CREATE INDEX IF NOT EXISTS inventory_adjustments_variant_idx ON inventory_adjustments(variant_id, created_at);
