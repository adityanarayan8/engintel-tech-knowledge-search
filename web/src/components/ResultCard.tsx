import Link from 'next/link'
import type { Hit } from '@/lib/types'
import TagList from './TagList'

export default function ResultCard({ hit }: { hit: Hit }) {
  return (
    <article className="card">
      <div className="cardtop">
        <h3><Link href={`/documents/${hit.id}`}>{hit.title}</Link></h3>
        <span className="score" title="Cosine similarity, 0 to 1">{hit.score.toFixed(3)}</span>
      </div>
      <div className="src">{hit.source}{hit.year ? ` · ${hit.year}` : ''}</div>
      <p>{hit.excerpt}</p>
      <TagList doc={hit} />
      <div style={{ marginTop: 10 }}>
        <Link href={`/documents/${hit.id}`}>View document →</Link>
      </div>
    </article>
  )
}
