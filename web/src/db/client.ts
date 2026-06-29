import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const url = process.env.DATABASE_URL || 'postgres://edks:edks@localhost:5440/edks'

const pooled = url.includes('-pooler') || url.includes('pgbouncer=true')

const g = globalThis as unknown as { pg?: ReturnType<typeof postgres> }

export const sql = g.pg ?? postgres(url, {
  max: pooled ? 1 : 10,
  prepare: !pooled,
})
if (process.env.NODE_ENV !== 'production') g.pg = sql

export const db = drizzle(sql, { schema })
