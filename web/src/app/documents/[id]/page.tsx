import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { byId, related } from '@/db/documents'
import TagList from '@/components/TagList'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const doc = Number.isInteger(Number(id)) ? await byId(Number(id)) : null
  if (!doc) return { title: 'Document not found' }
  return {
    title: doc.title,
    description: doc.abstract.slice(0, 200),
  }
}

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const key = Number(id)
  if (!Number.isInteger(key) || key < 1) notFound()

  const doc = await byId(key)
  if (!doc) notFound()
  const neighbours = await related(key)

  return (
    <div className="detail">
      <div className="meta"><Link href="/">← Back to search</Link></div>
      <h1>{doc.title}</h1>
      <div className="src" style={{ marginBottom: 12 }}>{doc.source}{doc.year ? ` · ${doc.year}` : ''}</div>
      <TagList doc={doc} />

      <h2 style={{ marginTop: 22 }}>Abstract</h2>
      <p className="abstract">{doc.abstract}</p>

      <h2 style={{ marginTop: 22 }}>Record</h2>
      <dl className="kv">
        <dt>Source</dt><dd>{doc.source}</dd>
        <dt>NTRS document ID</dt><dd>{doc.externalId}</dd>
        <dt>Publication year</dt><dd>{doc.year ?? 'Not recorded'}</dd>
        <dt>Discipline</dt><dd>{doc.discipline ?? 'Untagged'}</dd>
        <dt>Material</dt><dd>{doc.material ?? 'Untagged'}</dd>
        <dt>Component</dt><dd>{doc.component ?? 'Untagged'}</dd>
        <dt>Failure mode</dt><dd>{doc.failureMode ?? 'Untagged'}</dd>
        <dt>Source URL</dt>
        <dd>{doc.sourceUrl
          ? <a href={doc.sourceUrl} target="_blank" rel="noreferrer">{doc.sourceUrl}</a>
          : 'Not available'}</dd>
      </dl>

      <h2 style={{ marginTop: 26 }}>Related documents</h2>
      {neighbours.map((n) => (
        <article className="card" key={n.id}>
          <div className="cardtop">
            <h3><Link href={`/documents/${n.id}`}>{n.title}</Link></h3>
            <span className="score">{n.score.toFixed(3)}</span>
          </div>
          <div className="src">{n.source}{n.year ? ` · ${n.year}` : ''}</div>
          <TagList doc={n} />
        </article>
      ))}
    </div>
  )
}
