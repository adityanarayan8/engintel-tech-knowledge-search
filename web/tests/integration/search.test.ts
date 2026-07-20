import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { db, sql as pg } from '@/db/client'
import { byId, related, search, stats } from '@/db/documents'
import { options } from '@/db/filters'
import { embed } from '@/lib/embed'
import type { SearchQuery } from '@/lib/params'

const base: SearchQuery = {
  query: '', topK: 10, discipline: null, material: null,
  component: null, failureMode: null, yearFrom: null, yearTo: null,
}

let vector: number[]

beforeAll(async () => {
  vector = await embed('what causes fatigue cracks around bolt holes')
})

afterAll(async () => {
  await pg.end()
})

describe('database', () => {
  it('answers a trivial query', async () => {
    const rows = await db.execute<{ n: number }>(sql`select 1 as n`)
    expect(rows[0].n).toBe(1)
  })

  it('has the pgvector extension and the hnsw index', async () => {
    const ext = await db.execute<{ n: number }>(sql`select count(*)::int as n from pg_extension where extname = 'vector'`)
    expect(ext[0].n).toBe(1)
    const idx = await db.execute<{ n: number }>(sql`select count(*)::int as n from pg_indexes where indexname = 'documents_embedding_hnsw'`)
    expect(idx[0].n).toBe(1)
  })

  it('exposes the summary view and the relevance function', async () => {
    const view = await db.execute<{ n: number }>(sql`select count(*)::int as n from engineering_document_summary`)
    expect(view[0].n).toBeGreaterThan(0)
    const fn = await db.execute<{ score: number }>(sql`select relevance(0.25) as score`)
    expect(Number(fn[0].score)).toBeCloseTo(0.75, 6)
  })

  it('is seeded with embedded documents', async () => {
    const s = await stats()
    expect(s.documents).toBeGreaterThan(300)
    expect(s.indexed).toBe(s.documents)
    expect(s.dimensions).toBe(384)
  })
})

describe('search', () => {
  it('returns ranked hits with a complete shape', async () => {
    const hits = await search(vector, { ...base, query: 'fatigue cracks at bolt holes' })
    expect(hits.length).toBe(10)

    const [first] = hits
    expect(first).toMatchObject({
      id: expect.any(Number),
      title: expect.any(String),
      excerpt: expect.any(String),
      source: expect.any(String),
      score: expect.any(Number),
    })
    expect(first.score).toBeGreaterThan(0)
    expect(first.score).toBeLessThanOrEqual(1)
  })

  it('orders results by descending score', async () => {
    const hits = await search(vector, { ...base, query: 'fatigue' })
    const scores = hits.map((h) => h.score)
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeLessThanOrEqual(scores[i - 1])
    }
  })

  it('honours top_k', async () => {
    expect((await search(vector, { ...base, topK: 3 })).length).toBe(3)
    expect((await search(vector, { ...base, topK: 1 })).length).toBe(1)
  })

  it('finds relevant documents for a plain language question', async () => {
    const v = await embed('how does surface finish affect fatigue life')
    const hits = await search(v, { ...base, topK: 10 })
    const text = hits.map((h) => `${h.title} ${h.excerpt}`.toLowerCase()).join(' ')
    expect(text).toMatch(/fatigue/)
  })

  it('truncates long abstracts into an excerpt', async () => {
    const hits = await search(vector, { ...base, topK: 10 })
    for (const h of hits) expect(h.excerpt.length).toBeLessThanOrEqual(330)
  })
})

describe('filters', () => {
  it('restricts results to the selected material', async () => {
    const hits = await search(vector, { ...base, material: 'Aluminum Alloy' })
    expect(hits.length).toBeGreaterThan(0)
    for (const h of hits) expect(h.material).toBe('Aluminum Alloy')
  })

  it('restricts results to the selected failure mode', async () => {
    const hits = await search(vector, { ...base, failureMode: 'Fatigue Cracking' })
    expect(hits.length).toBeGreaterThan(0)
    for (const h of hits) expect(h.failureMode).toBe('Fatigue Cracking')
  })

  it('applies the year range', async () => {
    const hits = await search(vector, { ...base, yearFrom: 1990, yearTo: 1999 })
    expect(hits.length).toBeGreaterThan(0)
    for (const h of hits) {
      expect(h.year).toBeGreaterThanOrEqual(1990)
      expect(h.year).toBeLessThanOrEqual(1999)
    }
  })

  it('combines several filters', async () => {
    const hits = await search(vector, {
      ...base, discipline: 'Structural Mechanics', failureMode: 'Fatigue Cracking', yearFrom: 1980,
    })
    for (const h of hits) {
      expect(h.discipline).toBe('Structural Mechanics')
      expect(h.failureMode).toBe('Fatigue Cracking')
      expect(h.year).toBeGreaterThanOrEqual(1980)
    }
  })

  it('returns nothing for a filter combination with no documents', async () => {
    const hits = await search(vector, { ...base, yearFrom: 2099, yearTo: 2100 })
    expect(hits).toEqual([])
  })

  it('lists filter options that match the seeded data', async () => {
    const f = await options()
    expect(f.disciplines).toContain('Materials Science')
    expect(f.materials).toContain('Aluminum Alloy')
    expect(f.failureModes).toContain('Fatigue Cracking')
    expect(f.disciplines).toEqual([...f.disciplines].sort())
    expect(f.yearMin).toBeGreaterThanOrEqual(1900)
    expect(f.yearMax).toBeGreaterThanOrEqual(f.yearMin!)
  })
})

describe('document retrieval', () => {
  it('fetches a document by id', async () => {
    const [hit] = await search(vector, { ...base, topK: 1 })
    const doc = await byId(hit.id)
    expect(doc).not.toBeNull()
    expect(doc!.id).toBe(hit.id)
    expect(doc!.title).toBe(hit.title)
    expect(doc!.abstract.length).toBeGreaterThan(hit.excerpt.length - 4)
    expect(doc!.externalId).toMatch(/^\d+$/)
  })

  it('returns null for an unknown id', async () => {
    expect(await byId(99999999)).toBeNull()
  })

  it('returns related documents excluding the document itself', async () => {
    const [hit] = await search(vector, { ...base, topK: 1 })
    const neighbours = await related(hit.id)
    expect(neighbours.length).toBe(5)
    expect(neighbours.map((n) => n.id)).not.toContain(hit.id)
    const scores = neighbours.map((n) => n.score)
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeLessThanOrEqual(scores[i - 1])
    }
  })
})
