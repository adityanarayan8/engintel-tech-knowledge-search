import { stats } from '@/db/documents'
import { readBenchmark } from '@/lib/benchmark'
import { ok, serverError } from '@/lib/http'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const [counts, benchmark] = await Promise.all([stats(), readBenchmark()])
    return ok({ ...counts, benchmark })
  } catch (err) {
    return serverError('stats', err)
  }
}
