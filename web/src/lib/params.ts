export type SearchQuery = {
  query: string
  topK: number
  discipline: string | null
  material: string | null
  component: string | null
  failureMode: string | null
  yearFrom: number | null
  yearTo: number | null
}

export class BadRequest extends Error {}

const maxTopK = 50
const maxQuery = 500

function str(v: string | null) {
  const s = (v ?? '').trim()
  return s.length ? s : null
}

function num(v: string | null, field: string) {
  const s = str(v)
  if (s === null) return null
  const n = Number(s)
  if (!Number.isInteger(n)) throw new BadRequest(`${field} must be an integer`)
  return n
}

export function parseSearch(p: URLSearchParams): SearchQuery {
  const query = str(p.get('query') ?? p.get('q'))
  if (!query) throw new BadRequest('query is required')
  if (query.length > maxQuery) throw new BadRequest(`query must be ${maxQuery} characters or fewer`)

  const topK = num(p.get('top_k'), 'top_k') ?? 10
  if (topK < 1 || topK > maxTopK) throw new BadRequest(`top_k must be between 1 and ${maxTopK}`)

  const yearFrom = num(p.get('year_from'), 'year_from')
  const yearTo = num(p.get('year_to'), 'year_to')
  for (const [name, y] of [['year_from', yearFrom], ['year_to', yearTo]] as const) {
    if (y !== null && (y < 1900 || y > 2100)) throw new BadRequest(`${name} must be between 1900 and 2100`)
  }
  if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
    throw new BadRequest('year_from must not be greater than year_to')
  }

  return {
    query,
    topK,
    discipline: str(p.get('discipline')),
    material: str(p.get('material')),
    component: str(p.get('component')),
    failureMode: str(p.get('failure_mode')),
    yearFrom,
    yearTo,
  }
}

export function parseId(raw: string) {
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1) throw new BadRequest('document id must be a positive integer')
  return n
}
