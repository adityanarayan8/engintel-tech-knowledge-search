import { asc, max, min } from 'drizzle-orm'
import { db } from './client'
import { components, disciplines, documents, failureModes, materials } from './schema'
import type { Filters } from '@/lib/types'

export async function options(): Promise<Filters> {
  const [disc, mat, comp, fail, years] = await Promise.all([
    db.select({ name: disciplines.name }).from(disciplines).orderBy(asc(disciplines.name)),
    db.select({ name: materials.name }).from(materials).orderBy(asc(materials.name)),
    db.select({ name: components.name }).from(components).orderBy(asc(components.name)),
    db.select({ name: failureModes.name }).from(failureModes).orderBy(asc(failureModes.name)),
    db.select({ lo: min(documents.publicationYear), hi: max(documents.publicationYear) }).from(documents),
  ])

  return {
    disciplines: disc.map((r) => r.name),
    materials: mat.map((r) => r.name),
    components: comp.map((r) => r.name),
    failureModes: fail.map((r) => r.name),
    yearMin: years[0]?.lo ?? null,
    yearMax: years[0]?.hi ?? null,
  }
}
