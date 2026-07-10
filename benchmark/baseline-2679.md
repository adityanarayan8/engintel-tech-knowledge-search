# Benchmark results

Measured 2026-08-12T04:43:50+00:00. Services: docker compose (web, api, postgres). Client: macOS-15.6.1-arm64-arm-64bit, 10 CPUs.
Embedding model sentence-transformers/all-MiniLM-L6-v2 on `cpu`.

## Index

- 2679 documents, 2679 with embeddings
- 384-dimensional vectors, HNSW index, cosine distance

## Search latency

End-to-end `GET /api/search` over HTTP: query embedding plus pgvector lookup. 120 requests cycling 22 fixed queries, top_k=10, filters: none.

| min | mean | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- | --- |
| 13.72 ms | 37.07 ms | 21.68 ms | 109.54 ms | 214.85 ms | 288.01 ms |

## Database query latency

The pgvector query measured directly against PostgreSQL, excluding HTTP and embedding time. 120 queries, top_k=10.

| min | mean | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- | --- |
| 0.71 ms | 1.1 ms | 0.94 ms | 1.83 ms | 2.25 ms | 8.58 ms |

## Ingestion

- 2679 documents embedded and inserted in 177.366 s
- 15.1 documents/second, batch size 64

## Retrieval quality

22 engineering queries with lexically defined relevance labels (see `queries.json` for the exact rule).

- Recall@5: **0.1916**
- Recall@10: **0.3193**
- Precision@5: 0.3545
- Precision@10: 0.3273
- MRR: **0.574**
- Average results returned: 10.0

Recall@k uses the full relevant set as the denominator, so a query with 20 relevant documents can score at most 0.25 at k=5. Per-query relevant-set sizes are listed below.

| query | relevant docs | hits@5 | hits@10 | recall@10 | first relevant rank |
| --- | --- | --- | --- | --- | --- |
| What causes fatigue cracks around bolt holes? | 7 | 1 | 3 | 0.4286 | 1 |
| How does surface finish affect fatigue life? | 18 | 4 | 5 | 0.2778 | 1 |
| What factors increase stress concentration in aluminum brackets? | 5 | 0 | 0 | 0.0 | none in top 10 |
| How does thermal cycling affect mechanical components? | 11 | 3 | 4 | 0.3636 | 3 |
| How do material properties influence fatigue failure? | 17 | 0 | 2 | 0.1176 | 8 |
| How do residual stresses from welding affect crack growth? | 7 | 3 | 4 | 0.5714 | 2 |
| What causes delamination in composite laminates after impact? | 30 | 2 | 4 | 0.1333 | 1 |
| How does creep limit the life of turbine blades at high temperature? | 16 | 0 | 1 | 0.0625 | 6 |
| What conditions lead to stress corrosion cracking in alloys? | 25 | 2 | 5 | 0.2 | 1 |
| How does hydrogen embrittlement reduce the strength of steel? | 11 | 3 | 5 | 0.4545 | 1 |
| Does shot peening improve fatigue resistance? | 6 | 4 | 5 | 0.8333 | 1 |
| What is fretting fatigue at contact surfaces? | 3 | 2 | 2 | 0.6667 | 1 |
| How is fatigue crack growth rate predicted? | 11 | 3 | 3 | 0.2727 | 2 |
| How is fracture toughness measured in metallic specimens? | 16 | 2 | 4 | 0.25 | 1 |
| What drives buckling of thin walled shells and panels? | 6 | 3 | 4 | 0.6667 | 1 |
| Why do rolling element bearings fail in service? | 18 | 0 | 2 | 0.1111 | 9 |
| What causes bending failure of gear teeth? | 19 | 1 | 4 | 0.2105 | 4 |
| Which nondestructive methods detect cracks before failure? | 13 | 1 | 1 | 0.0769 | 2 |
| How is burst pressure of composite pressure vessels determined? | 11 | 3 | 6 | 0.5455 | 2 |
| How do defects from additive manufacturing affect mechanical properties? | 7 | 0 | 1 | 0.1429 | 7 |
| What controls the strength of adhesively bonded joints? | 5 | 0 | 2 | 0.4 | 6 |
| How does acoustic and vibration loading cause structural fatigue? | 21 | 2 | 5 | 0.2381 | 3 |

## Query plan

`EXPLAIN (ANALYZE, BUFFERS)` for one representative search:

```
Limit  (cost=457.57..471.86 rows=10 width=20) (actual time=0.410..0.471 rows=10 loops=1)
  Buffers: shared hit=541
  ->  Index Scan using documents_embedding_hnsw on documents d  (cost=457.57..4288.37 rows=2679 width=20) (actual time=0.410..0.469 rows=10 loops=1)
        Order By: (embedding <=> '[...384 floats...]'::vector)
        Filter: (embedding IS NOT NULL)
        Buffers: shared hit=541
Planning:
  Buffers: shared hit=1
Planning Time: 0.128 ms
Execution Time: 0.489 ms
```
