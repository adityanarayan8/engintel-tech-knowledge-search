import { search } from '@/db/documents'
import { embed, EmbeddingError } from '@/lib/embed'
import { fail, ok, serverError } from '@/lib/http'
import { BadRequest, parseSearch } from '@/lib/params'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams

  try {
    const q = parseSearch(params)
    const start = performance.now()
    const vector = await embed(q.query)
    const embedded = performance.now()
    const results = await search(vector, q)
    const done = performance.now()

    return ok({
      query: q.query,
      topK: q.topK,
      filters: {
        discipline: q.discipline,
        material: q.material,
        component: q.component,
        failureMode: q.failureMode,
        yearFrom: q.yearFrom,
        yearTo: q.yearTo,
      },
      count: results.length,
      timings: {
        embedMs: Math.round(embedded - start),
        searchMs: Math.round(done - embedded),
        totalMs: Math.round(done - start),
      },
      results,
    })
  } catch (err) {
    if (err instanceof BadRequest) return fail(400, err.message)
    if (err instanceof EmbeddingError) return fail(503, 'embedding service unavailable')
    return serverError('search', err)
  }
}
