import { afterAll, describe, expect, it } from 'vitest'
import { sql as pg } from '@/db/client'
import { GET as searchRoute } from '@/app/api/search/route'
import { GET as documentRoute } from '@/app/api/documents/[id]/route'
import { GET as filtersRoute } from '@/app/api/filters/route'
import { GET as statsRoute } from '@/app/api/stats/route'
import { GET as healthRoute } from '@/app/api/health/route'
import { GET as liveRoute } from '@/app/api/health/live/route'
import { GET as readyRoute } from '@/app/api/health/ready/route'

const call = (qs: string) => searchRoute(new Request(`http://test/api/search${qs}`))
const document = (id: string) => documentRoute(new Request('http://test'), { params: Promise.resolve({ id }) })

afterAll(async () => {
  await pg.end()
})

describe('GET /api/search', () => {
  it('returns results and timings', async () => {
    const res = await call('?query=fatigue cracks at bolt holes&top_k=5')
    expect(res.status).toBe(200)

    const body = await res.json()
    expect(body.count).toBe(5)
    expect(body.results).toHaveLength(5)
    expect(body.topK).toBe(5)
    expect(body.timings.totalMs).toBeGreaterThanOrEqual(0)
    expect(Object.keys(body.results[0]).sort()).toEqual([
      'component', 'discipline', 'excerpt', 'failureMode', 'id',
      'material', 'score', 'source', 'sourceUrl', 'title', 'year',
    ])
  })

  it('echoes the applied filters', async () => {
    const res = await call('?query=weld&material=Steel&year_from=1990')
    const body = await res.json()
    expect(body.filters.material).toBe('Steel')
    expect(body.filters.yearFrom).toBe(1990)
    expect(body.filters.component).toBeNull()
  })

  it('rejects a missing query with 400', async () => {
    const res = await call('')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'query is required' })
  })

  it('rejects an out of range top_k with 400', async () => {
    const res = await call('?query=a&top_k=500')
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/top_k/)
  })

  it('rejects an inverted year range with 400', async () => {
    const res = await call('?query=a&year_from=2010&year_to=1990')
    expect(res.status).toBe(400)
  })

  it('returns an empty list when filters exclude everything', async () => {
    const res = await call('?query=fatigue&year_from=2099&year_to=2100')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.count).toBe(0)
    expect(body.results).toEqual([])
  })
})

describe('GET /api/documents/:id', () => {
  it('returns the document and its neighbours', async () => {
    const found = await (await call('?query=fatigue&top_k=1')).json()
    const res = await document(String(found.results[0].id))
    expect(res.status).toBe(200)

    const body = await res.json()
    expect(body.document.id).toBe(found.results[0].id)
    expect(body.document.abstract.length).toBeGreaterThan(0)
    expect(body.document.externalId).toMatch(/^\d+$/)
    expect(body.related.length).toBe(5)
  })

  it('404s an unknown id', async () => {
    const res = await document('99999999')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'document not found' })
  })

  it('400s a non numeric id', async () => {
    expect((await document('abc')).status).toBe(400)
    expect((await document('-3')).status).toBe(400)
  })
})

describe('GET /api/filters', () => {
  it('lists the options backing the sidebar', async () => {
    const body = await (await filtersRoute()).json()
    expect(body.disciplines.length).toBeGreaterThan(1)
    expect(body.materials).toContain('Aluminum Alloy')
    expect(body.components.length).toBeGreaterThan(1)
    expect(body.failureModes).toContain('Fatigue Cracking')
    expect(typeof body.yearMin).toBe('number')
  })
})

describe('GET /api/stats', () => {
  it('reports index size read from the database', async () => {
    const body = await (await statsRoute()).json()
    expect(body.documents).toBeGreaterThan(300)
    expect(body.indexed).toBe(body.documents)
    expect(body.dimensions).toBe(384)
  })
})

describe('GET /api/health', () => {
  it('reports database and embedding service state', async () => {
    const res = await healthRoute()
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.status).toBe('ok')
    expect(body.database.ok).toBe(true)
    expect(body.embeddings.ok).toBe(true)
    expect(body.embeddings.dimensions).toBe(384)
  })

  it('answers liveness without touching any dependency', async () => {
    const res = await liveRoute()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })

  it('answers readiness once postgres and the embedding service are up', async () => {
    const res = await readyRoute()
    const body = await res.json()
    expect(res.status).toBe(200)
    expect(body.status).toBe('ok')
    expect(body.database.ok).toBe(true)
    expect(body.embeddings.ok).toBe(true)
  })
})
