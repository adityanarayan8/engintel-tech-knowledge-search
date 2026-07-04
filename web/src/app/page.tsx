'use client'

import { useEffect, useState } from 'react'
import FilterPanel, { empty, type Selection } from '@/components/FilterPanel'
import ResultCard from '@/components/ResultCard'
import { GearsPanel } from '@/components/Gears'
import type { Filters, Hit } from '@/lib/types'

const examples = [
  'What causes fatigue cracks around bolt holes?',
  'How does surface finish affect fatigue life?',
  'What factors increase stress concentration in aluminum brackets?',
  'How does thermal cycling affect mechanical components?',
  'How do material properties influence fatigue failure?',
]

type Payload = {
  count: number
  timings: { embedMs: number; searchMs: number; totalMs: number }
  results: Hit[]
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters | null>(null)
  const [sel, setSel] = useState<Selection>(empty)
  const [res, setRes] = useState<Payload | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/filters')
      .then((r) => r.json())
      .then(setFilters)
      .catch(() => setError('Could not load filter options.'))
  }, [])

  async function run(text: string, s: Selection) {
    if (!text.trim()) {
      setError('Enter a search query.')
      setRes(null)
      return
    }
    setBusy(true)
    setError('')

    const p = new URLSearchParams({ query: text, top_k: '10' })
    if (s.discipline) p.set('discipline', s.discipline)
    if (s.material) p.set('material', s.material)
    if (s.component) p.set('component', s.component)
    if (s.failureMode) p.set('failure_mode', s.failureMode)
    if (s.yearFrom) p.set('year_from', s.yearFrom)
    if (s.yearTo) p.set('year_to', s.yearTo)

    try {
      const r = await fetch(`/api/search?${p}`)
      const body = await r.json()
      if (!r.ok) {
        setError(body.error ?? 'Search failed.')
        setRes(null)
      } else {
        setRes(body)
      }
    } catch {
      setError('Search request failed.')
      setRes(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>Engineering Design Knowledge Search</h1>
      <p className="sub">Semantic search across engineering design and failure knowledge.</p>

      <div className="layout">
        <FilterPanel
          filters={filters}
          value={sel}
          onChange={(next) => { setSel(next); if (res) run(query, next) }}
          onReset={() => { setSel(empty); if (res) run(query, empty) }}
        />

        <section>
          <form className="searchrow" onSubmit={(e) => { e.preventDefault(); run(query, sel) }}>
            <input
              type="text"
              value={query}
              placeholder="Describe the problem, e.g. crack growth at fastener holes"
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search query"
            />
            <button type="submit" disabled={busy}>{busy ? 'Searching' : 'Search'}</button>
          </form>

          <div className="examples">
            {examples.map((e) => (
              <button key={e} type="button" onClick={() => { setQuery(e); run(e, sel) }}>{e}</button>
            ))}
          </div>

          {error && <div className="error">{error}</div>}

          {res && !error && (
            <>
              <div className="meta">
                {res.count} result{res.count === 1 ? '' : 's'} · embedding {res.timings.embedMs} ms ·
                {' '}vector search {res.timings.searchMs} ms
              </div>
              {res.results.length === 0
                ? <div className="empty">No documents matched. Try widening the filters.</div>
                : res.results.map((h) => <ResultCard key={h.id} hit={h} />)}
            </>
          )}

          {!res && !error && (
            <div className="empty intro">
              <GearsPanel />
              <p>Enter a question in plain language. Results are ranked by vector similarity, not keyword overlap.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
