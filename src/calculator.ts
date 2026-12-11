import data from '../public/stats.json'
export type Stat = typeof data.stats[number]
export function rangeFor(stat: Stat, category: number, multiplier: number) {
  const base = stat.base[category]
  if (base == null) throw new Error('Unsupported category')
  const center = base * 10 * (data.rank + 1) * data.disposition * multiplier
  const inverted = stat.id === 'combo-negative' || stat.id === 'ammo-efficiency'
  // Parry Angle is stored as a percentage, but the game omits its percent sign.
  const display = (v: number) => stat.unit === '×' ? 1 + v : stat.unit === '%' || stat.id === 'parry' ? v * (inverted ? -100 : 100) : v
  const low = display(center * .9), high = display(center * 1.1)
  return { min: Math.min(low, high), max: Math.max(low, high), low, high }
}
export function grade(value: number, range: ReturnType<typeof rangeFor>) {
  const position = (value - range.low) / (range.high - range.low)
  return { score: Math.max(0, Math.min(100, position * 100)), outside: value < range.min - .05 || value > range.max + .05 }
}
export function normalizeNegativeInput(input: string, range: ReturnType<typeof rangeFor>) {
  return input !== '' && Number(input) > 0 && range.max < 0 ? `-${input.replace(/^\+/, '')}` : input
}
export function spliceValue(range: ReturnType<typeof rangeFor>, ...qualities: number[]) {
  const quality = Math.max(...qualities)
  return { quality, value: range.low + (range.high - range.low) * quality / 100 }
}
