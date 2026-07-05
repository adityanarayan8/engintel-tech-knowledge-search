import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const out = resolve(import.meta.dirname, '../src/generated')
mkdirSync(out, { recursive: true })

let results = 'null'
try {
  results = readFileSync(resolve(import.meta.dirname, '../../benchmark/results.json'), 'utf8')
} catch {
  console.log('no benchmark results to bundle')
}

writeFileSync(resolve(out, 'benchmark.json'), results)
