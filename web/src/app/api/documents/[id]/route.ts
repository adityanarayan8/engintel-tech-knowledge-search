import { byId, related } from '@/db/documents'
import { fail, ok, serverError } from '@/lib/http'
import { BadRequest, parseId } from '@/lib/params'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params

  try {
    const key = parseId(id)
    const doc = await byId(key)
    if (!doc) return fail(404, 'document not found')
    return ok({ document: doc, related: await related(key) })
  } catch (err) {
    if (err instanceof BadRequest) return fail(400, err.message)
    return serverError('documents', err)
  }
}
