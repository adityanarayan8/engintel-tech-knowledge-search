# EngIntel | Engineering Design Knowledge Search

Semantic search across **22,559 public NASA engineering and materials reports**.

Enter a question in plain English, such as `what causes fatigue cracks around bolt holes?`, and
retrieve ranked documents that can be filtered by **discipline, material, component, failure mode,
and year**. Everything runs locally and requires **no API keys**.

Keyword search often fails because the person searching and the person who wrote the report may use
different terminology. For example, a search for `bolt hole cracking` should surface *Crack
initiation in riveted lap joints*. Semantic search is designed to capture that relationship.

## Live Interface

**[engintel-search.vercel.app](https://engintel-search.vercel.app)**

Three pages are served by the deployed application:

| Page | What it shows |
| ---- | ------------- |
| `/` | The search interface. A plain-English query returns ranked reports, each with a relevance score, publication year, and derived tags. The sidebar filters by discipline, material, component, failure mode, and year, and the measured embedding and search times are reported with every query. |
| `/documents/[id]` | A single report with its full abstract, every derived tag, its NTRS link, and the five nearest documents by cosine distance. |
| `/metrics` | A dashboard reading the live index: document count, vector dimensions, index type, and the recorded latency and retrieval-quality benchmarks. |

Queries worth trying: `what causes fatigue cracks around bolt holes`,
`how does surface finish affect fatigue life`, `thermal protection system tile bonding`.

The frontend runs on Vercel and the embedding service on free hosting that sleeps when idle, so the
first query after a quiet period takes up to two minutes while that container starts. Queries after
that return in well under a second, typically 300 to 800 ms end to end. The embedding timeout is set
to accommodate the cold start rather than fail the query.

## Stack

| Component                | Technology                       |
| ------------------------ | -------------------------------- |
| Frontend                 | Next.js 15, React 19, TypeScript |
| REST API                 | Next.js                          |
| Database                 | PostgreSQL 16                    |
| ORM                      | Drizzle ORM                      |
| Vector search            | pgvector 0.8                     |
| Vector index             | HNSW with cosine distance        |
| Embedding service        | FastAPI                          |
| Embedding model          | `all-MiniLM-L6-v2`               |
| Embedding size           | 384 dimensions                   |
| Local services           | Docker Compose                   |
| Deployment configuration | Kustomize                        |
| CI                       | GitHub Actions                   |

## How It Works

At seed time, the application converts each document's **title and abstract** into a vector and
stores the result in PostgreSQL. A search query is passed through the same embedding model.
PostgreSQL then finds the nearest stored vectors using cosine distance with the `<=>` operator. The
`relevance()` function converts that distance into a score between **0 and 1**.

The corpus comes from the public **NASA Technical Reports Server API**, so document titles,
abstracts, and citation URLs are taken from real NASA records. The API does not provide publication
years, so the application derives the year from each accession number. Metadata tags are assigned
using keyword rules and should be treated as approximate classifications rather than authoritative
labels.

## Performance

| Metric                     |                 2,679 docs |                  22,559 docs |
| -------------------------- | -------------------------: | ---------------------------: |
| Search p50 / p95 / p99     | 21.68 / 109.54 / 214.85 ms | **12.36 / 28.98 / 53.77 ms** |
| DB query p50 / p95 / p99   |      0.94 / 1.83 / 2.25 ms |    **0.67 / 1.06 / 1.81 ms** |
| Recall@5 / Recall@10       |              0.192 / 0.319 |                0.104 / 0.141 |
| Precision@5 / Precision@10 |              0.355 / 0.327 |                0.373 / 0.300 |
| MRR                        |                      0.574 |                    **0.677** |
| Mean relevant set size     |                       12.9 |                         36.6 |

The database query is not the bottleneck. Across **22,559 documents**, the DB query has a p50
latency of **0.67 ms**, while the end-to-end search p50 is **12.36 ms**. About **95% of request
time** is spent generating the query embedding. `EXPLAIN` reports an HNSW index scan of **0.528 ms**
across all 22,559 rows.

Recall decreases at the larger corpus size because the relevant document set grows from **12.9 to
36.6 documents** while `k` remains fixed. At 22,559 documents, Recall@5 is capped at **0.137** under
this evaluation setup. Precision@5 and MRR both increase with the larger corpus.

The evaluation uses **22 engineering queries** with lexical relevance labels. The scoring process
does not use the embedding model, so the evaluation does not directly measure the model against
itself.

## Ingestion

Loading all **22,559 documents** takes:

| Environment   |    Time |    Throughput |
| ------------- | ------: | ------------: |
| Container CPU | 1,171 s | 19.3 docs/sec |
| Apple MPS     |   370 s | 61.0 docs/sec |

The HNSW index takes **4.7 seconds** to build.

### Storage

```text
Documents relation: 107 MB
Vector index:        44 MB
Database total:     115 MB
```

Three ingestion changes were measured across two back-to-back runs:

* Batch size increased from **64 to 256**
* Embedding was overlapped with database inserts
* The HNSW index was dropped during bulk loading

These changes produced between **1.4x and 2.1x higher throughput**. Beyond that point, throughput is
hardware-bound. Running **1, 2, and 4 concurrent embedding requests** produced **21.6, 22.6, and
21.1 docs/sec**, respectively. The difference is within run-to-run noise.

## Running It

Fetch the NASA corpus:

```bash
python scripts/fetchcorpus.py
```

Build and start the application stack:

```bash
docker compose up --build -d
```

Initialize the database:

```bash
docker compose run --rm init
```

The application runs on port 3100, the embedding service on 8100, and PostgreSQL on 5440.

### Deploying

`render.yaml` is a Render blueprint that builds the web container from `web/Dockerfile` and reads
`DATABASE_URL`, `EMBEDDING_API_URL`, and `NEXT_PUBLIC_SITE_URL` from the environment rather than the
repository. `deploy/` holds the Kubernetes manifests for the same stack, with a kind overlay for
local clusters and an EKS overlay that swaps the in-cluster database for RDS.

## Testing

59 tests: 11 pytest, 16 Vitest unit tests, and 32 integration tests against a seeded database. CI
runs five parallel jobs on every push and all five pass.

## License

MIT, see [LICENSE](LICENSE). The NASA metadata is US government work and is not copyrighted.
