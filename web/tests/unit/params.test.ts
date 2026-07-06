import { describe, expect, it } from 'vitest'
import { BadRequest, parseId, parseSearch } from '@/lib/params'

const parse = (qs: string) => parseSearch(new URLSearchParams(qs))

describe('parseSearch', () => {
  it('defaults top_k to 10 and leaves filters unset', () => {
    const q = parse('query=fatigue cracks')
    expect(q.query).toBe('fatigue cracks')
    expect(q.topK).toBe(10)
    expect(q.discipline).toBeNull()
    expect(q.yearFrom).toBeNull()
  })

  it('accepts q as an alias for query', () => {
    expect(parse('q=weld+cracking').query).toBe('weld cracking')
  })

  it('trims the query and rejects blank ones', () => {
    expect(parse('query=  bolt hole  ').query).toBe('bolt hole')
    expect(() => parse('query=   ')).toThrow(BadRequest)
    expect(() => parse('')).toThrow(/query is required/)
  })

  it('rejects an over-long query', () => {
    expect(() => parse(`query=${'x'.repeat(501)}`)).toThrow(/500 characters/)
  })

  it('bounds top_k', () => {
    expect(parse('query=a&top_k=50').topK).toBe(50)
    expect(() => parse('query=a&top_k=0')).toThrow(/between 1 and 50/)
    expect(() => parse('query=a&top_k=51')).toThrow(/between 1 and 50/)
    expect(() => parse('query=a&top_k=abc')).toThrow(/integer/)
    expect(() => parse('query=a&top_k=1.5')).toThrow(/integer/)
  })

  it('reads every metadata filter', () => {
    const q = parse('query=a&discipline=Materials Science&material=Steel&component=Gear&failure_mode=Wear')
    expect(q.discipline).toBe('Materials Science')
    expect(q.material).toBe('Steel')
    expect(q.component).toBe('Gear')
    expect(q.failureMode).toBe('Wear')
  })

  it('treats empty filter values as unset', () => {
    const q = parse('query=a&discipline=&material=')
    expect(q.discipline).toBeNull()
    expect(q.material).toBeNull()
  })

  it('validates the year range', () => {
    const q = parse('query=a&year_from=1990&year_to=2005')
    expect([q.yearFrom, q.yearTo]).toEqual([1990, 2005])
    expect(() => parse('query=a&year_from=2010&year_to=1990')).toThrow(/not be greater/)
    expect(() => parse('query=a&year_from=1200')).toThrow(/between 1900 and 2100/)
    expect(() => parse('query=a&year_to=3000')).toThrow(/between 1900 and 2100/)
  })

  it('allows an open ended year range', () => {
    expect(parse('query=a&year_from=1995').yearTo).toBeNull()
    expect(parse('query=a&year_to=1995').yearFrom).toBeNull()
  })
})

describe('parseId', () => {
  it('accepts positive integers', () => {
    expect(parseId('42')).toBe(42)
  })

  it('rejects anything else', () => {
    for (const bad of ['0', '-1', 'abc', '1.5', '']) {
      expect(() => parseId(bad)).toThrow(BadRequest)
    }
  })
})
