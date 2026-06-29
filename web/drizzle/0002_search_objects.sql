CREATE OR REPLACE FUNCTION relevance(dist double precision)
RETURNS double precision
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$ SELECT greatest(0.0, least(1.0, 1.0 - dist)) $$;
--> statement-breakpoint
CREATE OR REPLACE VIEW engineering_document_summary AS
SELECT d.id,
       d.external_id,
       d.title,
       d.abstract,
       d.source,
       d.source_url,
       d.publication_year,
       disc.name AS discipline,
       mat.name  AS material,
       comp.name AS component,
       fm.name   AS failure_mode,
       d.embedding,
       d.created_at
FROM documents d
LEFT JOIN disciplines disc ON disc.id = d.discipline_id
LEFT JOIN materials mat ON mat.id = d.material_id
LEFT JOIN components comp ON comp.id = d.component_id
LEFT JOIN failure_modes fm ON fm.id = d.failure_mode_id;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS documents_embedding_hnsw
ON documents USING hnsw (embedding vector_cosine_ops);
