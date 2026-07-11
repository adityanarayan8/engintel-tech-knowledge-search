import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { db } from '@/db/client'
import { embedHealth } from '@/lib/embed'

export const dynamic = 'force-dynamic'

export async function GET() {
  let database = { ok: true, detail: '' }
  try {
    await db.execute(sql`select 1`)
  } catch (err) {
    console.error('[ready] database', err)
    database = { ok: false, detail: 'database unreachable' }
  }

  const embeddings = await embedHealth()
  const ready = database.ok && embeddings.ok
  return NextResponse.json({ status: ready ? 'ok' : 'not ready', database, embeddings },
    { status: ready ? 200 : 503 })
}
