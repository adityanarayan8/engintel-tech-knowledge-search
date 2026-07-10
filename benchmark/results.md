# Benchmark results

Measured 2026-08-12T16:20:57+00:00. Services: docker compose (web, api, postgres). Client: macOS-15.6.1-arm64-arm-64bit, 10 CPUs.
Embedding model sentence-transformers/all-MiniLM-L6-v2 on `cpu`.

## Index

- 22559 documents, 22559 with embeddings
- 384-dimensional vectors, HNSW index, cosine distance
- 107 MB for the documents relation (25 MB heap, 44 MB vector index); 115 MB database total

## Search latency

End-to-end `GET /api/search` over HTTP: query embedding plus pgvector lookup. 150 requests cycling 22 fixed queries, top_k=10, filters: none.

| min | mean | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- | --- |
| 8.6 ms | 14.66 ms | 12.36 ms | 28.98 ms | 53.77 ms | 57.69 ms |

## Database query latency

The pgvector query measured directly against PostgreSQL, excluding HTTP and embedding time. 150 queries, top_k=10.

| min | mean | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- | --- |
| 0.47 ms | 0.73 ms | 0.67 ms | 1.06 ms | 1.81 ms | 4.46 ms |

## Ingestion

- 22559 documents embedded and inserted in 1171.226 s
- 19.26 documents/second, batch size 256

## Retrieval quality

22 engineering queries with lexically defined relevance labels (see `queries.json` for the exact rule).

- Recall@5: **0.1044**
- Recall@10: **0.1406**
- Precision@5: 0.3727
- Precision@10: 0.3
- MRR: **0.6765**
- Average results returned: 10.0

Recall@k uses the full relevant set as the denominator, so a query with 20 relevant documents can score at most 0.25 at k=5. Per-query relevant-set sizes are listed below.

| query | relevant docs | hits@5 | hits@10 | recall@10 | first relevant rank |
| --- | --- | --- | --- | --- | --- |
| What causes fatigue cracks around bolt holes? | 34 | 3 | 4 | 0.1176 | 1 |
| How does surface finish affect fatigue life? | 32 | 1 | 3 | 0.0938 | 1 |
| What factors increase stress concentration in aluminum brackets? | 14 | 1 | 1 | 0.0714 | 1 |
| How does thermal cycling affect mechanical components? | 27 | 1 | 1 | 0.037 | 4 |
| How do material properties influence fatigue failure? | 53 | 0 | 0 | 0.0 | none in top 10 |
| How do residual stresses from welding affect crack growth? | 8 | 3 | 4 | 0.5 | 1 |
| What causes delamination in composite laminates after impact? | 103 | 2 | 4 | 0.0388 | 1 |
| How does creep limit the life of turbine blades at high temperature? | 24 | 1 | 2 | 0.0833 | 1 |
| What conditions lead to stress corrosion cracking in alloys? | 60 | 3 | 4 | 0.0667 | 1 |
| How does hydrogen embrittlement reduce the strength of steel? | 17 | 3 | 4 | 0.2353 | 1 |
| Does shot peening improve fatigue resistance? | 12 | 5 | 6 | 0.5 | 1 |
| What is fretting fatigue at contact surfaces? | 5 | 3 | 3 | 0.6 | 1 |
| How is fatigue crack growth rate predicted? | 29 | 2 | 4 | 0.1379 | 1 |
| How is fracture toughness measured in metallic specimens? | 63 | 2 | 3 | 0.0476 | 1 |
| What drives buckling of thin walled shells and panels? | 95 | 4 | 8 | 0.0842 | 1 |
| Why do rolling element bearings fail in service? | 52 | 0 | 1 | 0.0192 | 10 |
| What causes bending failure of gear teeth? | 41 | 1 | 4 | 0.0976 | 5 |
| Which nondestructive methods detect cracks before failure? | 36 | 1 | 1 | 0.0278 | 3 |
| How is burst pressure of composite pressure vessels determined? | 19 | 3 | 5 | 0.2632 | 2 |
| How do defects from additive manufacturing affect mechanical properties? | 11 | 0 | 0 | 0.0 | none in top 10 |
| What controls the strength of adhesively bonded joints? | 16 | 0 | 0 | 0.0 | none in top 10 |
| How does acoustic and vibration loading cause structural fatigue? | 55 | 2 | 4 | 0.0727 | 2 |

## Query plan

`EXPLAIN (ANALYZE, BUFFERS)` for one representative search:

```
Limit  (cost=587.94..603.53 rows=10 width=20) (actual time=0.483..0.521 rows=10 loops=1)
  Buffers: shared hit=874
  ->  Index Scan using documents_embedding_hnsw on documents d  (cost=587.94..35744.77 rows=22559 width=20) (actual time=0.483..0.520 rows=10 loops=1)
        Order By: (embedding <=> '[...384 floats...]'::vector)
        Filter: (embedding IS NOT NULL)
        Buffers: shared hit=874
Planning:
  Buffers: shared hit=1
Planning Time: 0.063 ms
Execution Time: 0.528 ms
```
