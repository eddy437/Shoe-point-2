import './env.ts'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createApp } from './app.ts'
import { createDatabase } from './db.ts'

const dbPath = process.env.DATABASE_PATH ?? './data/shoe-point.sqlite'
mkdirSync(dirname(dbPath), { recursive: true })
const db = createDatabase(dbPath)
const port = Number(process.env.API_PORT ?? 3001)

createApp(db).listen(port, () => {
  console.log(`Shoe Point API listening on http://localhost:${port}`)
})
