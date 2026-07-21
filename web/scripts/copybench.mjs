import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const out = resolve(import.meta.dirname, '../src/generated')
const target = resolve(out, 'benchmark.json')
mkdirSync(out, { recursive: true })

let results = null
try {
  results = readFileSync(resolve(import.meta.dirname, '../../benchmark/results.json'), 'utf8')
} catch {
  if (existsSync(target) && readFileSync(target, 'utf8').trim() !== 'null') {
    console.log('keeping the bundled benchmark summary')
    process.exit(0)
  }
  console.log('no benchmark results to bundle')
}

writeFileSync(target, results ?? 'null')
