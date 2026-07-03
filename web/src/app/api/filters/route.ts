import { options } from '@/db/filters'
import { ok, serverError } from '@/lib/http'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return ok(await options())
  } catch (err) {
    return serverError('filters', err)
  }
}
