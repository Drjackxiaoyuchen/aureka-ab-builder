import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'
import { unzipSync, strFromU8 } from 'fflate'
const src = ['library', 'dna', 'entry', 'plan']
  .map((k) => 'export * from "./src/' + k + '.js"')
  .join('\n')
const code = buildSync({
  stdin: { contents: src, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  format: 'esm',
}).outputFiles[0].text
const {
  library,
  diagram,
  configFor,
  plan,
  pack,
  entryIssue,
  loadBank,
  readSeq,
  translate,
  sites,
  edits,
} = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
)
const bank = process.argv[2] ? loadBank(readFileSync(process.argv[2])) : null
const raw = (f, alt = false) =>
  Object.fromEntries(
    f.inputs.map((k, i) => [
      k,
      {
        kind: 'AA',
        text: 'ASGTV' + 'Q'.repeat(alt ? 92 : 89) + 'YGSA' + 'D'.repeat(i),
      },
    ]),
  )
let count = 0,
  entryCount = 0,
  configs = 0
assert.equal(library.length, 37)
assert.equal(new Set(library.map((f) => f.id)).size, 37)
for (const f of library) {
  assert.match(diagram(f), /<svg/)
  const geometry = (svg) => svg.replace(/#[0-9a-f]{6}\b/gi, '#color')
  assert.equal(geometry(diagram(f)), geometry(diagram(f, false, true)))
  for (const route of ['blocks', ...(bank?.[f.id] ? ['entry'] : [])]) {
    const opt = { ...configFor(f, bank), route }
    if (route === 'entry' ? entryIssue(f) : f.issue) {
      const p = plan(f, opt, raw(f), bank)
      assert.ok(p.errors.length)
      assert.ok(!p.chains)
      assert.throws(() => pack(f, opt, p))
      continue
    }
    if (route === 'entry') entryCount++
    else count++
    for (const silence of f.fc ? [true, false] : [false])
      for (const life of f.fc && f.id !== 'E02' ? ['', 'LS', 'YTE'] : [''])
        for (const light of route === 'blocks' &&
        f.abml.includes('CL') &&
        f.id !== 'E12'
          ? ['kappa', 'lambda']
          : ['kappa']) {
          const o = { ...opt, silence, life, light },
            p = plan(f, o, raw(f), bank)
          assert.deepEqual(p.errors, [], f.id + ' ' + route + ' ' + p.errors)
          assert.ok(p.chains)
          const ids = (x) => x.fixed.map((d) => d.id)
          const preview = plan(f, o, {}, bank)
          assert.deepEqual(ids(p), ids(preview))
          assert.ok(!preview.orders && !preview.chains)
          assert.deepEqual(ids(p), ids(plan(f, o, raw(f, true), bank)))
          for (const c of p.chains) {
            assert.equal(sites(c.product).length, 0)
            assert.equal(
              translate(
                c.product.slice(0, route === 'entry' ? -20 : undefined),
              ),
              c.aa + '**',
            )
            assert.ok(!c.aa.includes('*'))
            for (const d of c.donors.filter((d) => d.left)) {
              assert.equal(d.dna.slice(13, 17), d.left)
              assert.equal(d.dna.slice(-17, -13), d.right)
              assert.deepEqual(sites(d.dna), ['CGTCTC', 'GAGACG'])
            }
          }
          configs++
        }
    const p = plan(f, opt, raw(f), bank)
    const files = unzipSync(pack(f, opt, p))
    assert.equal(JSON.parse(strFromU8(files['design.json'])).format, f.id)
    for (const c of p.chains) {
      const gb = strFromU8(files[c.name + '.gb'])
      assert.equal(
        gb
          .split('ORIGIN')[1]
          .replace(/[^actg]/g, '')
          .toUpperCase(),
        c.product,
      )
      for (const q of c.features)
        assert.ok(q.start >= 0 && q.end <= c.product.length && q.start < q.end)
    }
  }
}
assert.match(diagram(library[0]), />Knob<\/text>/)
assert.match(diagram(library[0]), />Hole<\/text>/)
assert.match(diagram(library[0]), /S–S/)
assert.match(diagram(library[0], false, true), /#0000ff/)
assert.equal(count, 29)
if (bank) assert.equal(entryCount, 16)
const f = library[0],
  o = configFor(f)
const native = plan(f, o, raw(f)),
  edited = plan(f, { ...o, silence: true, life: 'LS' }, raw(f))
assert.equal(native.seq['VL.ab'].dna, edited.seq['VL.ab'].dna)
assert.notDeepEqual(native.fixed, edited.fixed)
assert.ok(edited.chains[0].aa.includes('P EAAGG'.replace(' ', '')))
assert.ok(edited.chains[0].aa.includes('SLSLSPGK'))
assert.ok(edited.chains[0].aa.includes('LHEALHSHY'))
assert.throws(() => readSeq('GCT'.repeat(100) + 'TAA', 'DNA'))
assert.throws(() => readSeq('GCT'.repeat(100) + 'CGTCTC', 'DNA'))
assert.throws(() => readSeq('GCT'.repeat(100) + 'N', 'DNA'))
assert.throws(() => readSeq('X'.repeat(100), 'AA'))
assert.throws(() => edits(library[1], { life: 'LS' }))
assert.throws(() => edits(library[25], { silence: true }))
assert.equal(readSeq('>VH.a\n' + 'GCT'.repeat(100), 'DNA').aa, 'A'.repeat(100))
console.log({
  formats: library.length,
  separateChainDesigns: count,
  entryDesigns: entryCount,
  configurations: configs,
})
