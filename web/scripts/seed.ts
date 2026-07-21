import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { sql } from 'drizzle-orm'
import { db, sql as pg } from '../src/db/client'
import { components, disciplines, documents, failureModes, materials } from '../src/db/schema'

type Record = {
  external_id: string
  title: string
  abstract: string
  source: string
  source_url: string | null
  publication_year: number
  discipline: string | null
  material: string | null
  component: string | null
  failure_mode: string | null
}

const root = resolve(import.meta.dirname, '../..')
const api = process.env.EMBEDDING_API_URL || 'http://localhost:8100'
const naive = process.env.SEED_MODE === 'naive'
const batchSize = Number(process.env.SEED_BATCH_SIZE || (naive ? 64 : 256))
const pipeline = !naive

async function embedBatch(texts: string[]) {
  const res = await fetch(`${api}/embed/batch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ texts }),
  })
  if (!res.ok) throw new Error(`embedding service returned ${res.status}: ${await res.text()}`)
  const body = (await res.json()) as { embeddings: number[][] }
  return body.embeddings
}

function chunks<T>(items: T[], size: number) {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

type Lookup = typeof disciplines | typeof materials | typeof components | typeof failureModes

async function fill(table: Lookup, names: (string | null)[]) {
  const unique = [...new Set(names.filter((n): n is string => !!n))].sort()
  if (unique.length) {
    await db.insert(table).values(unique.map((name) => ({ name }))).onConflictDoNothing()
  }
  const rows = await db.select({ id: table.id, name: table.name }).from(table)
  return new Map(rows.map((r) => [r.name, r.id]))
}

async function main() {
  const file = resolve(root, 'data/corpus.json.gz')
  if (!existsSync(file)) {
    console.error(
      `no corpus at ${file}\n\n` +
      'The corpus is not tracked in git and is built by:\n' +
      '  python scripts/fetchcorpus.py\n\n' +
      'That fetches ~22.5k records from the NASA NTRS API and takes about 40 minutes.\n' +
      'A smaller corpus for development:\n' +
      '  python scripts/fetchcorpus.py --pages 3 --target 5000',
    )
    process.exit(1)
  }

  const raw = gunzipSync(readFileSync(file))
  const all = JSON.parse(raw.toString('utf8')) as Record[]
  const limit = Number(process.env.SEED_LIMIT || 0)
  const corpus = limit > 0 ? all.slice(0, limit) : all
  console.log(`loaded ${corpus.length} records${limit > 0 ? ` (limited from ${all.length})` : ''}`)

  await db.execute(sql`truncate documents, disciplines, materials, components, failure_modes restart identity cascade`)

  if (!naive) await db.execute(sql`drop index if exists documents_embedding_hnsw`)

  const disc = await fill(disciplines, corpus.map((d) => d.discipline))
  const mat = await fill(materials, corpus.map((d) => d.material))
  const comp = await fill(components, corpus.map((d) => d.component))
  const fail = await fill(failureModes, corpus.map((d) => d.failure_mode))

  const batches = chunks(corpus, batchSize)
  const started = Date.now()
  let done = 0

  const texts = (batch: Record[]) => batch.map((d) => `${d.title}\n${d.abstract}`)
  let inflight = embedBatch(texts(batches[0]))

  for (let i = 0; i < batches.length; i++) {
    const chunk = batches[i]
    const vectors = await inflight
    if (pipeline) {
      inflight = i + 1 < batches.length ? embedBatch(texts(batches[i + 1])) : Promise.resolve([])
    }

    await db.insert(documents).values(chunk.map((d, j) => ({
      externalId: d.external_id,
      title: d.title,
      abstract: d.abstract,
      source: d.source,
      sourceUrl: d.source_url,
      publicationYear: d.publication_year,
      disciplineId: d.discipline ? disc.get(d.discipline) : null,
      materialId: d.material ? mat.get(d.material) : null,
      componentId: d.component ? comp.get(d.component) : null,
      failureModeId: d.failure_mode ? fail.get(d.failure_mode) : null,
      embedding: vectors[j],
    })))

    if (!pipeline && i + 1 < batches.length) {
      inflight = embedBatch(texts(batches[i + 1]))
    }

    done += chunk.length
    if (i % 10 === 0 || done === corpus.length) {
      const rate = done / ((Date.now() - started) / 1000)
      console.log(`  ${done}/${corpus.length} (${rate.toFixed(1)} docs/sec)`)
    }
  }

  const embedSeconds = (Date.now() - started) / 1000

  const indexStart = Date.now()
  await db.execute(sql`set maintenance_work_mem = '256MB'`)
  if (naive) {
    await db.execute(sql`reindex index documents_embedding_hnsw`)
  } else {
    await db.execute(sql`
      create index if not exists documents_embedding_hnsw
      on documents using hnsw (embedding vector_cosine_ops)
    `)
  }
  await db.execute(sql`analyze documents`)
  const indexSeconds = (Date.now() - indexStart) / 1000

  const [size] = await db.execute<{ total: string; table: string; index: string }>(sql`
    select pg_size_pretty(pg_total_relation_size('documents')) as total,
           pg_size_pretty(pg_relation_size('documents')) as table,
           pg_size_pretty(pg_relation_size('documents_embedding_hnsw')) as index
  `)

  const seconds = embedSeconds + indexSeconds
  writeFileSync(resolve(root, 'benchmark/ingestion.json'), JSON.stringify({
    documents: done,
    seconds: Number(seconds.toFixed(3)),
    perSecond: Number((done / seconds).toFixed(2)),
    embedAndInsertSeconds: Number(embedSeconds.toFixed(3)),
    embedAndInsertPerSecond: Number((done / embedSeconds).toFixed(2)),
    indexBuildSeconds: Number(indexSeconds.toFixed(3)),
    batchSize,
    storage: size,
    measuredAt: new Date().toISOString(),
  }, null, 2) + '\n')

  console.log(`seeded ${done} documents in ${seconds.toFixed(1)}s (${(done / seconds).toFixed(1)} docs/sec)`)
  console.log(`  embed+insert ${embedSeconds.toFixed(1)}s, hnsw build ${indexSeconds.toFixed(1)}s`)
  console.log(`  documents relation ${size.total} (table ${size.table}, vector index ${size.index})`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => pg.end())
