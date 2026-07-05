import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import bundled from '@/generated/benchmark.json'
import type { BenchmarkSummary } from './types'

const file = process.env.BENCHMARK_FILE || resolve(process.cwd(), '../benchmark/results.json')

export async function readBenchmark(): Promise<BenchmarkSummary | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as BenchmarkSummary
  } catch {
    return (bundled as BenchmarkSummary | null) ?? null
  }
}
