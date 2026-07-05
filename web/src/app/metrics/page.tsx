import type { Metadata } from 'next'
import { stats } from '@/db/documents'
import { readBenchmark } from '@/lib/benchmark'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'System performance',
  description: 'Index size, search latency and retrieval quality for the document index.',
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="stat">
      <div className="val">{value}</div>
      <div className="key">{label}</div>
    </div>
  )
}

export default async function Metrics() {
  const [counts, bench] = await Promise.all([stats(), readBenchmark()])

  return (
    <>
      <h1>System performance</h1>
      <p className="sub">Index size read live from PostgreSQL. Latency and retrieval quality come from the last benchmark run.</p>

      <h2>Index</h2>
      <div className="grid">
        <Stat value={counts.documents.toLocaleString()} label="Total documents" />
        <Stat value={counts.indexed.toLocaleString()} label="Indexed with embeddings" />
        <Stat value={counts.dimensions} label="Embedding dimensions" />
        <Stat value={`${counts.yearMin ?? '?'}-${counts.yearMax ?? '?'}`} label="Publication years" />
        <Stat value={counts.disciplines} label="Disciplines" />
        <Stat value={counts.materials} label="Materials" />
        <Stat value={counts.components} label="Components" />
        <Stat value={counts.failureModes} label="Failure modes" />
      </div>

      {!bench ? (
        <div className="empty">
          No benchmark results found. Run <code>python benchmark/bench.py</code> to generate
          <code> benchmark/results.json</code>, then reload this page.
        </div>
      ) : (
        <>
          <h2>Search latency</h2>
          <p className="note" style={{ marginTop: 0 }}>
            End-to-end HTTP latency of <code>GET /api/search</code>: query embedding plus the pgvector
            query. {bench.search.requests} requests, top_k={bench.search.topK}, filters: {bench.search.filters}.
          </p>
          <div className="grid">
            <Stat value={`${bench.search.p50} ms`} label="p50" />
            <Stat value={`${bench.search.p95} ms`} label="p95" />
            <Stat value={`${bench.search.p99} ms`} label="p99" />
            <Stat value={`${bench.search.max} ms`} label="max" />
            <Stat value={`${bench.search.min} ms`} label="min" />
            <Stat value={`${bench.search.mean} ms`} label="mean" />
          </div>

          <h2>Database query latency</h2>
          <p className="note" style={{ marginTop: 0 }}>
            The pgvector similarity query measured directly against PostgreSQL, without HTTP or embedding
            time. {bench.database.queries} queries.
          </p>
          <div className="grid">
            <Stat value={`${bench.database.p50} ms`} label="p50" />
            <Stat value={`${bench.database.p95} ms`} label="p95" />
            <Stat value={`${bench.database.p99} ms`} label="p99" />
          </div>

          <h2>Ingestion</h2>
          <div className="grid">
            <Stat value={bench.ingestion.documents.toLocaleString()} label="Documents processed" />
            <Stat value={`${bench.ingestion.seconds}s`} label="Total time" />
            <Stat value={bench.ingestion.perSecond} label="Documents / second" />
          </div>

          <h2>Retrieval quality</h2>
          <div className="grid">
            <Stat value={bench.quality.queries} label="Benchmark queries" />
            <Stat value={bench.quality.recall5.toFixed(3)} label="Recall@5" />
            <Stat value={bench.quality.recall10.toFixed(3)} label="Recall@10" />
            <Stat value={bench.quality.mrr.toFixed(3)} label="MRR" />
            <Stat value={bench.quality.avgResults.toFixed(1)} label="Avg results returned" />
          </div>

          <h2>Reading the percentiles</h2>
          <table>
            <tbody>
              <tr><th>p50</th><td>Half of the measured searches finished faster than this. The typical case.</td></tr>
              <tr><th>p95</th><td>95% of searches finished below this. 1 in 20 was slower.</td></tr>
              <tr><th>p99</th><td>99% of searches finished below this. The slow tail users still hit occasionally.</td></tr>
            </tbody>
          </table>

          <h2 style={{ marginTop: 26 }}>Run environment</h2>
          <table>
            <tbody>
              {Object.entries(bench.environment).map(([k, v]) => (
                <tr key={k}><th>{k}</th><td>{String(v)}</td></tr>
              ))}
              <tr><th>measured at</th><td>{bench.ranAt}</td></tr>
            </tbody>
          </table>
        </>
      )}

      <p className="fineprint pagenote">
        Discipline, material, component and failure-mode tags are derived locally by a keyword rule
        and are not part of the NASA record.
      </p>
    </>
  )
}
