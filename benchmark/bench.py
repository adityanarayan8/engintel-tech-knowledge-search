"""Measures search latency, database latency and retrieval quality.

Everything it reports is measured during the run. Ingestion numbers are read
from benchmark/ingestion.json, which the seed script writes.

  python benchmark/bench.py
"""

import argparse
import gzip
import json
import platform
import os
import re
import statistics
import subprocess
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import psycopg

root = Path(__file__).resolve().parents[1]
web = os.getenv("WEB_URL", "http://localhost:3100")
dsn = os.getenv("DATABASE_URL", "postgres://edks:edks@localhost:5440/edks")
api = os.getenv("EMBEDDING_API_URL", "http://localhost:8100")

def get(url, timeout=30):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return json.load(r)

def post(url, payload, timeout=60):
    body = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)

def pct(values, p):
    if not values:
        return 0.0
    ordered = sorted(values)

    i = max(0, min(len(ordered) - 1, int(round(p / 100 * len(ordered) + 0.5)) - 1))
    return ordered[i]

def summarise(values):
    return {
        "min": round(min(values), 2),
        "mean": round(statistics.fmean(values), 2),
        "p50": round(pct(values, 50), 2),
        "p95": round(pct(values, 95), 2),
        "p99": round(pct(values, 99), 2),
        "max": round(max(values), 2),
    }

def labels(corpus, spec):
    """Resolve each query's lexical rule to a set of external document ids."""
    out = {}
    for q in spec["queries"]:
        pats = [re.compile("|".join(r"\b" + re.escape(t) + r"\b" for t in g)) for g in q["all"]]
        need = min(2, len(pats))
        ids = set()
        for d in corpus:
            title = d["title"].lower()
            full = title + " " + d["abstract"].lower()
            if all(p.search(full) for p in pats) and sum(1 for p in pats if p.search(title)) >= need:
                ids.add(d["external_id"])
        out[q["id"]] = ids
    return out

def searchurl(text, k):
    return f"{web}/api/search?" + urllib.parse.urlencode({"query": text, "top_k": k})

def latency(queries, k, rounds):
    """Repeats the fixed query set until at least `rounds` requests are made."""
    times = []
    counts = []
    i = 0
    while len(times) < rounds:
        q = queries[i % len(queries)]
        start = time.perf_counter()
        body = get(searchurl(q["text"], k))
        times.append((time.perf_counter() - start) * 1000)
        counts.append(body["count"])
        i += 1
    return times, counts

def dblatency(conn, vectors, k, rounds):
    sql = """
        select id, relevance(embedding <=> %s::vector) as score
        from engineering_document_summary
        where embedding is not null
        order by embedding <=> %s::vector
        limit %s
    """
    times = []
    i = 0
    while len(times) < rounds:
        vec = vectors[i % len(vectors)]
        with conn.cursor() as cur:
            start = time.perf_counter()
            cur.execute(sql, (vec, vec, k))
            cur.fetchall()
            times.append((time.perf_counter() - start) * 1000)
        i += 1
    return times

def quality(conn, spec, truth, k):
    rows = []
    hits5 = []
    hits10 = []
    ranks = []
    counts = []

    for q in spec["queries"]:
        relevant = truth[q["id"]]
        vec = post(f"{api}/embed", {"text": q["text"]})["embedding"]
        lit = "[" + ",".join(str(x) for x in vec) + "]"
        with conn.cursor() as cur:
            cur.execute("""
                select external_id from engineering_document_summary
                where embedding is not null
                order by embedding <=> %s::vector limit %s
            """, (lit, k))
            ranked = [r[0] for r in cur.fetchall()]

        counts.append(len(ranked))
        top5 = [d for d in ranked[:5] if d in relevant]
        top10 = [d for d in ranked[:10] if d in relevant]
        r5 = len(top5) / len(relevant) if relevant else 0.0
        r10 = len(top10) / len(relevant) if relevant else 0.0
        rank = next((i + 1 for i, d in enumerate(ranked) if d in relevant), None)

        hits5.append(r5)
        hits10.append(r10)
        ranks.append(1 / rank if rank else 0.0)
        rows.append({
            "id": q["id"],
            "query": q["text"],
            "relevantDocuments": len(relevant),
            "hitsAt5": len(top5),
            "hitsAt10": len(top10),
            "recallAt5": round(r5, 4),
            "recallAt10": round(r10, 4),
            "precisionAt5": round(len(top5) / 5, 4),
            "precisionAt10": round(len(top10) / 10, 4),
            "firstRelevantRank": rank,
        })

    return rows, {
        "queries": len(rows),
        "recall5": round(statistics.fmean(hits5), 4),
        "recall10": round(statistics.fmean(hits10), 4),
        "precision5": round(statistics.fmean(r["precisionAt5"] for r in rows), 4),
        "precision10": round(statistics.fmean(r["precisionAt10"] for r in rows), 4),
        "mrr": round(statistics.fmean(ranks), 4),
        "avgResults": round(statistics.fmean(counts), 2),
    }

def explain(conn, vec, k):
    with conn.cursor() as cur:
        cur.execute("""
            explain (analyze, buffers)
            select id, relevance(embedding <=> %s::vector) as score
            from engineering_document_summary
            where embedding is not null
            order by embedding <=> %s::vector limit %s
        """, (vec, vec, k))
        plan = "\n".join(r[0] for r in cur.fetchall())

    return re.sub(r"'\[[-0-9e.,+ ]+\]'::vector", "'[...384 floats...]'::vector", plan)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--requests", type=int, default=120)
    ap.add_argument("--top-k", type=int, default=10)
    ap.add_argument("--warmup", type=int, default=10)
    ap.add_argument("--deployment", default="docker compose (web, api, postgres)",
                    help="recorded in the results so the numbers are attributable")
    args = ap.parse_args()

    spec = json.loads((root / "benchmark" / "queries.json").read_text())
    corpusfile = root / "data" / "corpus.json.gz"
    if not corpusfile.exists():
        raise SystemExit(f"no corpus at {corpusfile}; run `python scripts/fetchcorpus.py` first")
    with gzip.open(corpusfile, "rt", encoding="utf-8") as f:
        corpus = json.load(f)
    queries = spec["queries"]
    truth = labels(corpus, spec)

    health = get(f"{api}/health")
    conn = psycopg.connect(dsn, autocommit=True)
    with conn.cursor() as cur:
        cur.execute("select count(*), count(embedding), max(vector_dims(embedding)) from documents")
        total, indexed, dims = cur.fetchone()
        cur.execute("""
            select pg_size_pretty(pg_total_relation_size('documents')),
                   pg_size_pretty(pg_relation_size('documents')),
                   pg_size_pretty(pg_relation_size('documents_embedding_hnsw')),
                   pg_size_pretty(pg_database_size(current_database()))
        """)
        relation, heap, vindex, dbsize = cur.fetchone()

    print(f"index: {indexed}/{total} documents with {dims}-dimensional embeddings ({relation})")

    print(f"warming up ({args.warmup} requests)")
    latency(queries, args.top_k, args.warmup)

    print(f"search latency: {args.requests} requests over {len(queries)} queries")
    times, counts = latency(queries, args.top_k, args.requests)
    search = summarise(times)

    print("database latency")
    vectors = ["[" + ",".join(str(x) for x in post(f"{api}/embed", {"text": q['text']})["embedding"]) + "]"
               for q in queries]
    dbtimes = dblatency(conn, vectors, args.top_k, args.requests)
    database = summarise(dbtimes)

    print("retrieval quality")
    rows, qual = quality(conn, spec, truth, max(10, args.top_k))

    plan = explain(conn, vectors[0], args.top_k)

    ingestfile = root / "benchmark" / "ingestion.json"
    ingestion = json.loads(ingestfile.read_text()) if ingestfile.exists() else None

    env = {
        "deployment": args.deployment,
        "clientPlatform": platform.platform(),
        "machine": platform.machine(),
        "cpuCount": os.cpu_count(),
        "python": platform.python_version(),
        "embeddingModel": health["model"],
        "embeddingDevice": health["device"],
        "postgres": conn.execute("select version()").fetchone()[0].split(" on ")[0],
    }

    results = {
        "ranAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "environment": env,
        "index": {
            "documents": total,
            "indexed": indexed,
            "dimensions": dims,
            "documentsRelation": relation,
            "tableHeap": heap,
            "vectorIndex": vindex,
            "databaseTotal": dbsize,
        },
        "search": {
            "requests": len(times),
            "topK": args.top_k,
            "filters": "none",
            "distinctQueries": len(queries),
            **search,
        },
        "database": {"queries": len(dbtimes), "topK": args.top_k, **database},
        "ingestion": ingestion,
        "quality": qual,
        "perQuery": rows,
        "explainAnalyze": plan,
    }

    (root / "benchmark" / "results.json").write_text(json.dumps(results, indent=2) + "\n")
    writereport(results)
    conn.close()

    print()
    print(f"search   p50 {search['p50']} ms  p95 {search['p95']} ms  p99 {search['p99']} ms  max {search['max']} ms")
    print(f"database p50 {database['p50']} ms  p95 {database['p95']} ms  p99 {database['p99']} ms")
    print(f"quality  Recall@5 {qual['recall5']}  Recall@10 {qual['recall10']}  MRR {qual['mrr']}")

def writereport(r):
    q = r["quality"]
    s = r["search"]
    d = r["database"]
    ing = r["ingestion"]
    lines = [
        "# Benchmark results",
        "",
        f"Measured {r['ranAt']}. Services: {r['environment']['deployment']}. "
        f"Client: {r['environment']['clientPlatform']}, {r['environment']['cpuCount']} CPUs.",
        f"Embedding model {r['environment']['embeddingModel']} on `{r['environment']['embeddingDevice']}`.",
        "",
        "## Index",
        "",
        f"- {r['index']['documents']} documents, {r['index']['indexed']} with embeddings",
        f"- {r['index']['dimensions']}-dimensional vectors, HNSW index, cosine distance",
        f"- {r['index']['documentsRelation']} for the documents relation "
        f"({r['index']['tableHeap']} heap, {r['index']['vectorIndex']} vector index); "
        f"{r['index']['databaseTotal']} database total",
        "",
        "## Search latency",
        "",
        f"End-to-end `GET /api/search` over HTTP: query embedding plus pgvector lookup. "
        f"{s['requests']} requests cycling {s['distinctQueries']} fixed queries, top_k={s['topK']}, filters: {s['filters']}.",
        "",
        "| min | mean | p50 | p95 | p99 | max |",
        "| --- | --- | --- | --- | --- | --- |",
        f"| {s['min']} ms | {s['mean']} ms | {s['p50']} ms | {s['p95']} ms | {s['p99']} ms | {s['max']} ms |",
        "",
        "## Database query latency",
        "",
        f"The pgvector query measured directly against PostgreSQL, excluding HTTP and embedding time. "
        f"{d['queries']} queries, top_k={d['topK']}.",
        "",
        "| min | mean | p50 | p95 | p99 | max |",
        "| --- | --- | --- | --- | --- | --- |",
        f"| {d['min']} ms | {d['mean']} ms | {d['p50']} ms | {d['p95']} ms | {d['p99']} ms | {d['max']} ms |",
        "",
    ]

    if ing:
        lines += [
            "## Ingestion",
            "",
            f"- {ing['documents']} documents embedded and inserted in {ing['seconds']} s",
            f"- {ing['perSecond']} documents/second, batch size {ing['batchSize']}",
            "",
        ]

    lines += [
        "## Retrieval quality",
        "",
        f"{q['queries']} engineering queries with lexically defined relevance labels "
        "(see `queries.json` for the exact rule).",
        "",
        f"- Recall@5: **{q['recall5']}**",
        f"- Recall@10: **{q['recall10']}**",
        f"- Precision@5: {q['precision5']}",
        f"- Precision@10: {q['precision10']}",
        f"- MRR: **{q['mrr']}**",
        f"- Average results returned: {q['avgResults']}",
        "",
        "Recall@k uses the full relevant set as the denominator, so a query with 20 relevant "
        "documents can score at most 0.25 at k=5. Per-query relevant-set sizes are listed below.",
        "",
        "| query | relevant docs | hits@5 | hits@10 | recall@10 | first relevant rank |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for row in r["perQuery"]:
        rank = row["firstRelevantRank"] or "none in top 10"
        lines.append(f"| {row['query']} | {row['relevantDocuments']} | {row['hitsAt5']} | "
                     f"{row['hitsAt10']} | {row['recallAt10']} | {rank} |")

    lines += [
        "",
        "## Query plan",
        "",
        "`EXPLAIN (ANALYZE, BUFFERS)` for one representative search:",
        "",
        "```",
        r["explainAnalyze"],
        "```",
        "",
    ]

    (root / "benchmark" / "results.md").write_text("\n".join(lines))

if __name__ == "__main__":
    main()
