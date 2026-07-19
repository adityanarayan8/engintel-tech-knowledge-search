const base = process.env.EMBEDDING_API_URL || 'http://localhost:8100'

const requestTimeout = Number(process.env.EMBEDDING_TIMEOUT_MS || 30000)
const healthTimeout = Number(process.env.EMBEDDING_HEALTH_TIMEOUT_MS || 10000)

export class EmbeddingError extends Error {}

export async function embed(text: string, timeoutMs = requestTimeout): Promise<number[]> {
  const abort = AbortSignal.timeout(timeoutMs)
  let res: Response
  try {
    res = await fetch(`${base}/embed`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: abort,
    })
  } catch (err) {
    throw new EmbeddingError(`embedding service unreachable: ${(err as Error).message}`)
  }
  if (!res.ok) throw new EmbeddingError(`embedding service returned ${res.status}`)
  const body = (await res.json()) as { embedding: number[] }
  if (!Array.isArray(body.embedding)) throw new EmbeddingError('embedding service returned no vector')
  return body.embedding
}

export async function embedHealth() {
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(healthTimeout) })
    if (!res.ok) return { ok: false as const, detail: `status ${res.status}` }
    return { ok: true as const, ...(await res.json()) }
  } catch (err) {
    return { ok: false as const, detail: (err as Error).message }
  }
}
