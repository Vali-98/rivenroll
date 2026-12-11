import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

const data = JSON.parse(readFileSync('public/stats.json', 'utf8'))
const source = readFileSync('src/calculator.ts', 'utf8').replace("import data from '../public/stats.json'", `const data = ${JSON.stringify(data)}`)
const compiled = stripTypeScriptTypes(source)
const { rangeFor, grade, normalizeNegativeInput, spliceValue } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, `${a} != ${b}`)
const multishot = data.stats.find(s => s.id === 'multishot')
const range = rangeFor(multishot,0,data.layouts['3/1'].bonus)
close(range.min,91.125)
close(range.max,111.375)
close(grade(101.3,range).score,50.24691358024691)
for (const stat of data.stats) for (let category=0;category<5;category++) {
  if (stat.base[category] === null) continue
  for (const [key,layout] of Object.entries(data.layouts)) for (const negative of [false,true]) {
    if (negative && key.endsWith('/0')) continue
    if (!stat.traits.includes(negative ? 'negative' : 'positive')) continue
    const r = rangeFor(stat,category,negative ? layout.negative : layout.bonus)
    assert.ok(Number.isFinite(r.min) && r.max > r.min)
    close(grade(r.low,r).score,0)
    close(grade(r.high,r).score,100)
    close(grade((r.low+r.high)/2,r).score,50)
    assert.equal(grade(r.max+1,r).outside,true)
  }
}
assert.equal(data.stats.length,50)
assert.equal(new Set(data.stats.map(s => s.id)).size,50)
const spliced = data.stats.filter(s => s.spliced)
assert.equal(spliced.length,18)
assert.ok(spliced.every(s => s.traits.length === 1 && s.traits[0] === 'positive'))
for (const stat of spliced) {
  assert.ok(stat.recipes.length > 0)
  for (const recipe of stat.recipes) {
    assert.equal(recipe.length,2)
    for (const id of recipe) {
      const ingredient = data.stats.find(s => s.id === id)
      assert.ok(ingredient && !ingredient.spliced)
      for (let category=0;category<5;category++) if (stat.base[category] !== null) assert.notEqual(ingredient.base[category],null)
    }
  }
}
const ammo = rangeFor(data.stats.find(s => s.id === 'ammo-efficiency'),0,data.layouts['2/1'].bonus)
close(ammo.min,60.1425)
close(ammo.max,73.5075)
const parry = rangeFor(data.stats.find(s => s.id === 'parry'),4,data.layouts['3/1'].bonus)
close(parry.min,82.0125)
close(parry.max,100.2375)
const faction = rangeFor(data.stats.find(s => s.id === 'orokin'),0,data.layouts['3/1'].bonus)
close(faction.min,1.455625)
close(faction.max,1.556875)
const curse = rangeFor(multishot,0,data.layouts['3/1'].negative)
close(curse.low,-72.9)
close(curse.high,-89.1)
assert.equal(normalizeNegativeInput('89.1',curse),'-89.1')
assert.equal(normalizeNegativeInput('-89.1',curse),'-89.1')
assert.equal(normalizeNegativeInput('',curse),'')
const recoil = rangeFor(data.stats.find(s => s.id === 'recoil'),0,data.layouts['3/1'].negative)
assert.equal(normalizeNegativeInput('89.1',recoil),'89.1')
const negativeFaction = rangeFor(data.stats.find(s => s.id === 'corpus'),0,data.layouts['3/1'].negative)
assert.equal(normalizeNegativeInput('0.5',negativeFaction),'0.5')
const output = rangeFor(data.stats.find(s => s.id === 'weakpoint-damage'),0,data.layouts['3/1'].bonus)
const inherited = spliceValue(output,grade(curse.high,curse).score,20)
close(inherited.quality,100)
close(inherited.value,278.4375)
close(spliceValue(output,25,75).value,265.78125)
close(spliceValue(output,75,25).value,265.78125)
console.log('Calculator checks passed: all categories, layouts, signs, endpoints, midpoints, and out-of-range inputs.')
