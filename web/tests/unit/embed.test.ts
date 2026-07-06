import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed, EmbeddingError } from '@/lib/embed'

afterEach(() => vi.unstubAllGlobals())

function respond(body: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })))
}

describe('embed', () => {
  it('returns the vector from the service', async () => {
    respond({ embedding: [0.1, 0.2, 0.3], dimensions: 3 })
    expect(await embed('bolt hole cracking')).toEqual([0.1, 0.2, 0.3])
  })

  it('posts the query text to the embed endpoint', async () => {
    respond({ embedding: [1] })
    await embed('fretting fatigue')
    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(String(url)).toMatch(/\/embed$/)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ text: 'fretting fatigue' })
  })

  it('raises EmbeddingError on a bad status', async () => {
    respond({ detail: 'boom' }, 500)
    await expect(embed('x')).rejects.toBeInstanceOf(EmbeddingError)
  })

  it('raises EmbeddingError when the service is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNREFUSED') }))
    await expect(embed('x')).rejects.toThrow(/unreachable/)
  })

  it('raises EmbeddingError when the payload has no vector', async () => {
    respond({ dimensions: 384 })
    await expect(embed('x')).rejects.toThrow(/no vector/)
  })
})
