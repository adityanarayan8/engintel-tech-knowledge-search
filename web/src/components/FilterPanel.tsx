import type { Filters } from '@/lib/types'

export type Selection = {
  discipline: string
  material: string
  component: string
  failureMode: string
  yearFrom: string
  yearTo: string
}

export const empty: Selection = {
  discipline: '', material: '', component: '', failureMode: '', yearFrom: '', yearTo: '',
}

type Props = {
  filters: Filters | null
  value: Selection
  onChange: (next: Selection) => void
  onReset: () => void
}

export default function FilterPanel({ filters, value, onChange, onReset }: Props) {
  const set = (k: keyof Selection) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) =>
    onChange({ ...value, [k]: e.target.value })

  const dropdown = (k: keyof Selection, label: string, opts: string[]) => (
    <div className="field">
      <label htmlFor={k}>{label}</label>
      <select id={k} value={value[k]} onChange={set(k)}>
        <option value="">Any</option>
        {opts.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )

  return (
    <aside className="sidebar">
      <h2>Filters</h2>
      {dropdown('discipline', 'Discipline', filters?.disciplines ?? [])}
      {dropdown('material', 'Material', filters?.materials ?? [])}
      {dropdown('component', 'Component', filters?.components ?? [])}
      {dropdown('failureMode', 'Failure mode', filters?.failureModes ?? [])}

      <div className="field">
        <label htmlFor="yearFrom">Year</label>
        <div className="years">
          <input id="yearFrom" type="number" inputMode="numeric" placeholder={String(filters?.yearMin ?? 1960)}
            value={value.yearFrom} onChange={set('yearFrom')} aria-label="Year from" />
          <input id="yearTo" type="number" inputMode="numeric" placeholder={String(filters?.yearMax ?? 2025)}
            value={value.yearTo} onChange={set('yearTo')} aria-label="Year to" />
        </div>
      </div>

      <button type="button" className="ghost" onClick={onReset} style={{ width: '100%' }}>Clear filters</button>
    </aside>
  )
}
