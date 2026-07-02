export type Tags = {
  discipline: string | null
  material: string | null
  component: string | null
  failureMode: string | null
}

export type Hit = Tags & {
  id: number
  title: string
  excerpt: string
  source: string
  sourceUrl: string | null
  year: number | null
  score: number
}

export type Doc = Tags & {
  id: number
  externalId: string
  title: string
  abstract: string
  source: string
  sourceUrl: string | null
  year: number | null
}

export type Filters = {
  disciplines: string[]
  materials: string[]
  components: string[]
  failureModes: string[]
  yearMin: number | null
  yearMax: number | null
}

export type Stats = {
  documents: number
  indexed: number
  dimensions: number
  disciplines: number
  materials: number
  components: number
  failureModes: number
  yearMin: number | null
  yearMax: number | null
  benchmark: BenchmarkSummary | null
}

export type BenchmarkSummary = {
  ranAt: string
  environment: Record<string, string | number>
  search: {
    requests: number
    topK: number
    filters: string
    min: number
    mean: number
    p50: number
    p95: number
    p99: number
    max: number
  }
  database: {
    queries: number
    p50: number
    p95: number
    p99: number
  }
  ingestion: {
    documents: number
    seconds: number
    perSecond: number
  }
  quality: {
    queries: number
    recall5: number
    recall10: number
    mrr: number
    avgResults: number
  }
}
