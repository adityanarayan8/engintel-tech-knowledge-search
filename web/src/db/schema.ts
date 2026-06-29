import { pgTable, serial, text, integer, timestamp, vector, index, uniqueIndex, check } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const disciplines = pgTable('disciplines', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
})

export const materials = pgTable('materials', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
})

export const components = pgTable('components', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
})

export const failureModes = pgTable('failure_modes', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
})

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  externalId: text('external_id').notNull(),
  title: text('title').notNull(),
  abstract: text('abstract').notNull(),
  source: text('source').notNull(),
  sourceUrl: text('source_url'),
  publicationYear: integer('publication_year'),
  disciplineId: integer('discipline_id').references(() => disciplines.id),
  materialId: integer('material_id').references(() => materials.id),
  componentId: integer('component_id').references(() => components.id),
  failureModeId: integer('failure_mode_id').references(() => failureModes.id),
  embedding: vector('embedding', { dimensions: 384 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('documents_external_id_key').on(t.externalId),
  index('documents_discipline_idx').on(t.disciplineId),
  index('documents_material_idx').on(t.materialId),
  index('documents_component_idx').on(t.componentId),
  index('documents_failure_mode_idx').on(t.failureModeId),
  index('documents_year_idx').on(t.publicationYear),
  check('documents_year_range', sql`${t.publicationYear} between 1900 and 2100`),
])
