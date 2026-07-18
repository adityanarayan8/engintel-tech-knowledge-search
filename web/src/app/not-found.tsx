import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Page not found',
}

export default function NotFound() {
  return (
    <div className="empty intro">
      <h1>Page not found</h1>
      <p>
        That page does not exist. The document may have been removed, or the link may be wrong.
      </p>
      <p style={{ marginTop: 14 }}>
        <Link href="/">Back to search</Link>
      </p>
    </div>
  )
}
