import { sql } from 'drizzle-orm'
import { db } from './client'
import type { Doc, Hit, Stats } from '@/lib/types'
import type { SearchQuery } from '@/lib/params'

type Row = {
  id: number
  title: string
  abstract: string
  source: string
  source_url: string | null
  publication_year: number | null
  discipline: string | null
  material: string | null
  component: string | null
  failure_mode: string | null
  score: string | number
}

function excerpt(text: string, len = 320) {
  if (text.length <= len) return text
  const cut = text.slice(0, len)
  const stop = cut.lastIndexOf(' ')
  return (stop > 0 ? cut.slice(0, stop) : cut) + '...'
}

function toHit(r: Row): Hit {
  return {
    id: r.id,
    title: r.title,
    excerpt: excerpt(r.abstract),
    source: r.source,
    sourceUrl: r.source_url,
    year: r.publication_year,
    discipline: r.discipline,
    material: r.material,
    component: r.component,
    failureMode: r.failure_mode,
    score: Number(r.score),
  }
}

export async function search(embedding: number[], q: SearchQuery): Promise<Hit[]> {
  const vec = `[${embedding.join(',')}]`
  const rows = await db.execute<Row>(sql`
    select id, title, abstract, source, source_url, publication_year,
           discipline, material, component, failure_mode,
           relevance(embedding <=> ${vec}::vector) as score
    from engineering_document_summary
    where embedding is not null
      and (${q.discipline}::text is null or discipline = ${q.discipline})
      and (${q.material}::text is null or material = ${q.material})
      and (${q.component}::text is null or component = ${q.component})
      and (${q.failureMode}::text is null or failure_mode = ${q.failureMode})
      and (${q.yearFrom}::int is null or publication_year >= ${q.yearFrom})
      and (${q.yearTo}::int is null or publication_year <= ${q.yearTo})
    order by embedding <=> ${vec}::vector
    limit ${q.topK}
  `)
  return rows.map(toHit)
}

export async function byId(id: number): Promise<Doc | null> {
  const rows = await db.execute<Row & { external_id: string }>(sql`
    select id, external_id, title, abstract, source, source_url, publication_year,
           discipline, material, component, failure_mode
    from engineering_document_summary
    where id = ${id}
  `)
  const r = rows[0]
  if (!r) return null
  return {
    id: r.id,
    externalId: r.external_id,
    title: r.title,
    abstract: r.abstract,
    source: r.source,
    sourceUrl: r.source_url,
    year: r.publication_year,
    discipline: r.discipline,
    material: r.material,
    component: r.component,
    failureMode: r.failure_mode,
  }
}

export async function related(id: number, limit = 5): Promise<Hit[]> {
  const rows = await db.execute<Row>(sql`
    with target as (select embedding from documents where id = ${id})
    select d.id, d.title, d.abstract, d.source, d.source_url, d.publication_year,
           d.discipline, d.material, d.component, d.failure_mode,
           relevance(d.embedding <=> target.embedding) as score
    from engineering_document_summary d, target
    where d.id <> ${id} and d.embedding is not null and target.embedding is not null
    order by d.embedding <=> target.embedding
    limit ${limit}
  `)
  return rows.map(toHit)
}

export async function stats(): Promise<Omit<Stats, 'benchmark'>> {
  const rows = await db.execute<{
    documents: number
    indexed: number
    dimensions: number | null
    disciplines: number
    materials: number
    components: number
    failure_modes: number
    year_min: number | null
    year_max: number | null
  }>(sql`
    select count(*)::int as documents,
           count(embedding)::int as indexed,
           max(vector_dims(embedding))::int as dimensions,
           count(distinct discipline_id)::int as disciplines,
           count(distinct material_id)::int as materials,
           count(distinct component_id)::int as components,
           count(distinct failure_mode_id)::int as failure_modes,
           min(publication_year)::int as year_min,
           max(publication_year)::int as year_max
    from documents
  `)
  const r = rows[0]
  return {
    documents: r.documents,
    indexed: r.indexed,
    dimensions: r.dimensions ?? 0,
    disciplines: r.disciplines,
    materials: r.materials,
    components: r.components,
    failureModes: r.failure_modes,
    yearMin: r.year_min,
    yearMax: r.year_max,
  }
}
