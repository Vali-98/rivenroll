import { useEffect, useState } from 'react'
import data from '../public/stats.json'
import { rangeFor, grade, normalizeNegativeInput, spliceValue, type Stat } from './calculator'

function loadPins(): string[] {
  try {
    const p = JSON.parse(localStorage.getItem('riven-pins') || '[]')
    // Old pins did not distinguish bonuses from negatives; retain them as bonus pins.
    return Array.isArray(p) ? p.filter(x => typeof x === 'string').map(x => x.includes('/') ? x : `positive/${x}`) : []
  } catch { return [] }
}
function loadSelection(key: string, allowed: number[], fallback: number): number {
  try {
    const stored = localStorage.getItem(`riven-${key}`)
    const value = stored === null ? fallback : Number(stored)
    return allowed.includes(value) ? value : fallback
  } catch { return fallback }
}
export default function App() {
  const [category, setCategory] = useState(() => loadSelection('category', [0,1,2,3,4], 0))
  const [bonuses, setBonuses] = useState(() => loadSelection('bonuses', [2,3], 3))
  const [negatives, setNegatives] = useState(() => loadSelection('negatives', [0,1], 1))
  const [pins, setPins] = useState<string[]>(loadPins)
  const [values, setValues] = useState<Record<string,string>>({})
  const [focused, setFocused] = useState<string | null>(null)
  const [editing, setEditing] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => { try { localStorage.setItem('riven-pins', JSON.stringify(pins)) } catch { /* Optional storage. */ } }, [pins])
  useEffect(() => {
    try {
      localStorage.setItem('riven-category', String(category))
      localStorage.setItem('riven-bonuses', String(bonuses))
      localStorage.setItem('riven-negatives', String(negatives))
    } catch { /* Optional storage. */ }
  }, [category, bonuses, negatives])
  const layout = data.layouts[`${bonuses}/${negatives}` as keyof typeof data.layouts]
  const format = (n: number, unit: string) => `${unit === '×' ? '×' : ''}${n.toFixed(2)}${unit === '×' ? '' : unit}`
  const statName = (stat: Stat) => stat.id === 'fire-rate' && category === 4 ? 'Attack Speed' : stat.id === 'damage' && category === 4 ? 'Melee Damage' : stat.name
  function previews(stat: Stat, negative: boolean, quality: number) {
    return data.stats.filter(s => s.spliced && s.base[category] !== null).flatMap(output => output.recipes.filter(recipe => recipe.includes(stat.id)).flatMap(recipe => {
      const partner = data.stats.find(s => s.id === recipe.find(id => id !== stat.id))!
      const entered = partner.traits.filter(trait => trait === 'positive' || (!negative && negatives === 1)).flatMap(trait => {
        const input = values[`${category}/${trait}/${partner.id}`]
        if (!input?.trim() || !Number.isFinite(Number(input))) return []
        const partnerRange = rangeFor(partner, category, trait === 'negative' ? layout.negative : layout.bonus)
        const result = grade(Number(trait === 'negative' ? normalizeNegativeInput(input, partnerRange) : input), partnerRange)
        return result.outside ? [] : [{ quality: result.score, trait }]
      })
      const outputRange = rangeFor(output, category, layout.bonus)
      const candidates = entered.length ? entered : [{ quality: 0, trait: null }]
      return candidates.map(candidate => ({ output, partner, partnerTrait: candidate.trait, exact: candidate.trait !== null, ...spliceValue(outputRange, quality, candidate.quality) }))
    }))
  }
  function section(negative: boolean) {
    const trait = negative ? 'negative' : 'positive'
    const isPinned = (id: string) => pins.includes(`${trait}/${id}`)
    const query = search.trim().toLowerCase()
    const matches = (stat: typeof data.stats[number]) => query !== '' && statName(stat).toLowerCase().includes(query)
    const rows = data.stats.filter(s => s.base[category] !== null && s.traits.includes(trait)).sort((a,b) => Number(matches(b)) - Number(matches(a)) || Number(isPinned(b.id)) - Number(isPinned(a.id)))
    return <section className="stats" aria-label={negative ? 'Negative stats' : 'Bonus stats'}>
      <div className="table-head"><span>{negative ? 'Negative' : 'Bonus'}</span><span>Roll</span><span>Possible range</span><span>Quality</span></div>
      {rows.map(stat => {
        const key = `${category}/${trait}/${stat.id}`, rawInput = values[key] || ''
        const range = rangeFor(stat, category, negative ? layout.negative : layout.bonus)
        const input = negative ? normalizeNegativeInput(rawInput, range) : rawInput
        const result = input.trim() === '' || !Number.isFinite(Number(input)) ? null : grade(Number(input), range)
        const turnsInto = result && !result.outside && !stat.spliced ? previews(stat, negative, result.score) : []
        const color = result ? ['#ef737a','#eea45e','#e4d174','#77d5a3','#75baff'][Math.min(4,Math.floor(result.score / 20))] : undefined
        const name = statName(stat)
        const pinKey = `${trait}/${stat.id}`
        return <div className={`stat-row ${isPinned(stat.id) ? 'pinned' : ''}`} key={key}>
          <div className="stat-name"><button className="pin" aria-label={`${isPinned(stat.id) ? 'Unpin' : 'Pin'} ${name}`} aria-pressed={isPinned(stat.id)} onClick={() => setPins(p => p.includes(pinKey) ? p.filter(x => x !== pinKey) : [...p,pinKey])}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M8 3h8l-1 6 3 4v2H6v-2l3-4-1-6ZM12 15v7"/></svg></button><span>{name}</span></div>
          <div className="value-wrap"><input aria-label={`${trait} ${name} value`} type="number" step="any" placeholder="—" value={focused === key ? editing : input ? Number(input).toFixed(2) : ''} onFocus={e => { setEditing(e.currentTarget.value); setFocused(key) }} onBlur={() => { setFocused(null); if (negative) setValues(v => ({...v,[key]:normalizeNegativeInput(v[key] || '',range)})) }} onChange={e => { setEditing(e.target.value); setValues(v => ({...v,[key]:e.target.value})) }} /><span>{stat.unit}</span></div>
          <div className="range">{format(range.low,stat.unit)} <span>—</span> {format(range.high,stat.unit)}</div>
          <div className="quality" style={{color}} aria-live="polite"><span>{result ? `${result.score.toFixed(2)}%` : '—'}</span><div className="meter"><i style={{width:`${result?.score ?? 0}%`,background:color}} /></div>{result?.outside && <small>Out of range</small>}</div>
          {stat.spliced && <div className="splice-recipes" aria-label={`${name} combinations`}>{stat.recipes.map((recipe, index) => <span className="splice-recipe" key={recipe.join('/')}>
            {index > 0 && <span className="recipe-or">or </span>}{recipe.map(id => statName(data.stats.find(s => s.id === id)!)).join(' + ')}
          </span>)}</div>}
          {turnsInto.length > 0 && <div className="splice-preview" aria-label={`${trait} ${name} turns into`}>
            <div className="preview-heading">Turns into</div>
            {turnsInto.map(preview => <div className="preview-result" key={`${preview.output.id}/${preview.partner.id}/${preview.partnerTrait}`}>
              <span>{statName(preview.output)} <span className="preview-partner">with {preview.partnerTrait === 'negative' ? 'negative ' : ''}{statName(preview.partner)}</span></span>
              <strong title={preview.exact ? 'Uses the higher quality of both entered ingredients.' : 'Minimum result from this ingredient. Enter the partner to calculate the exact result.'}>{preview.exact ? '' : '≥ '}{format(preview.value, preview.output.unit)} <small>({preview.exact ? '' : '≥ '}{preview.quality.toFixed(2)}%)</small></strong>
            </div>)}
          </div>}
        </div>
      })}
    </section>
  }
  return <main><header><div className="brand"><img src={`${import.meta.env.BASE_URL}riven.png`} alt=""/><h1>Riven<span> / </span>Roll</h1></div><div className="header-actions"><button className="reset" onClick={() => setValues({})}>Clear values ↺</button><a className="wiki-button" href={data.source} target="_blank" rel="noreferrer">Wiki ↗</a></div></header>
    <div className="controls"><div className="options">{[{label:'Bonuses',options:[2,3],value:bonuses,set:setBonuses},{label:'Negatives',options:[0,1],value:negatives,set:setNegatives}].map(group => <div className="option" key={group.label}><span>{group.label}</span><div className="segmented">{group.options.map(n => <button key={n} aria-pressed={group.value === n} onClick={() => group.set(n)}>{n}</button>)}</div></div>)}</div>
    <nav aria-label="Weapon category">{data.categories.map((name,i) => <button key={name} aria-pressed={category === i} onClick={() => setCategory(i)}>{name}</button>)}</nav></div>
    <div className="search-wrap"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" aria-label="Search stats" placeholder="Search stats…" value={search} onChange={e => setSearch(e.target.value)} /></div>
    <div className={`stat-sections ${negatives === 1 ? 'has-negative' : ''}`}>{section(false)}{negatives === 1 && section(true)}</div>
  </main>
}
