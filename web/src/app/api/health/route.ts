import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { db } from '@/db/client'
import { embedHealth } from '@/lib/embed'

export const dynamic = 'force-dynamic'

export async function GET() {
  let database: { ok: boolean; detail?: string } = { ok: true }
  try {
    await db.execute(sql`select 1`)
  } catch (err) {
    console.error('[health] database', err)
    database = { ok: false, detail: 'database unreachable' }
  }

  const embeddings = await embedHealth()
  const healthy = database.ok && embeddings.ok
  return NextResponse.json({ status: healthy ? 'ok' : 'degraded', database, embeddings },
    { status: healthy ? 200 : 503 })
}
