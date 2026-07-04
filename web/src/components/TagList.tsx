import type { Tags } from '@/lib/types'

export default function TagList({ doc }: { doc: Tags }) {
  const tags = [doc.discipline, doc.material, doc.component, doc.failureMode].filter(Boolean)
  if (!tags.length) return null
  return (
    <div className="tags">
      {tags.map((t) => <span className="tag" key={t}>{t}</span>)}
    </div>
  )
}
