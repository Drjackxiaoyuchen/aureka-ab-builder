import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync, readFileSync } from 'node:fs'
import m from '../scripts/core.mjs'
const label = 'GGAG TGAC TCCC TACT CCAT AATG AGCC TTCG GCTT GGTA CGCT'.split(
  ' ',
)
assert.equal(Math.round(100 * m.score(label).fidelity), 81)
assert.equal(
  Math.round(
    100 *
      m.score([
        ...label,
        ...'ACCT CCGC ACAA AACA GAAA CAAG GCAC TAGA AAAT'.split(' '),
      ]).fidelity,
  ),
  80,
)
assert.throws(() => m.score(['GGAG', 'CTCC']))
assert.throws(() => m.score(['AATT']))
for (const [key, route, all, n] of [
  ['compact', 'compact', false, 20],
  ['domain', 'blocks', false, 28],
  ['compact-options', 'compact', true, 34],
  ['domain-options', 'blocks', true, 46],
]) {
  const panel = m.stockPanel(route, all)
  assert.equal(panel.blocks.length, n)
  assert.equal(panel.formats.length, 17)
  assert.equal(panel.formats.filter((x) => x.issue).length, 1)
  assert.equal(panel.formats.find((x) => x.id === 'E06').ids.size, 0)
  assert.equal(panel.t1 + panel.t2 - panel.overlap, n)
  if (!all) assert.equal(panel.chains.length, 42)
  if (key === 'compact') {
    assert.deepEqual([panel.t1, panel.t2, panel.overlap], [15, 13, 8])
    assert.equal(
      panel.blocks.reduce((s, b) => s + b.dna.length, 0),
      6988,
    )
    assert.deepEqual(panel.blocks.find((x) => x.code === 'C14').labels, [
      'Linker 15',
      'Linker 16',
    ])
  }
  for (const b of panel.blocks) {
    assert.equal(
      createHash('sha256')
        .update(b.dna)
        .digest('hex')
        .slice(0, 16)
        .toUpperCase(),
      b.id,
    )
    const tr = b.translation,
      payload = b.dna.slice(13, -13)
    assert.equal(payload.slice(0, 4), b.left)
    assert.equal(payload.slice(-4), b.right)
    assert.equal(payload.slice(tr.skip5, payload.length - tr.skip3), tr.coding)
    assert.equal(m.translate(tr.coding), tr.aa)
    for (const u of b.uses)
      assert.equal(m.translate(u.translation.segment), u.translation.segmentAA)
  }
  for (const [file, s] of Object.entries(m.panelFiles(panel)))
    assert.equal(readFileSync('stock/' + key + '/' + file, 'utf8'), s)
}
const bank = m.stockPanel('compact', true)
let n = 0,
  chains = 0
for (const f of m.library.filter((x) => m.supported(x.id))) {
  const raw = (extra) =>
    Object.fromEntries(
      f.inputs.map((k, i) => [
        k,
        { text: 'ASGTV'.repeat(20 + i) + extra, kind: 'AA' },
      ]),
    )
  for (const life of f.fc && f.id !== 'E02' ? ['', 'LS', 'YTE'] : [''])
    for (const silence of f.fc ? [false, true] : [false]) {
      const o = { ...m.configFor(f), silence, life }
      assert.equal(o.route, 'compact')
      const p = m.plan(f, o, raw(''))
      assert.deepEqual(p.errors, [])
      const before = m.plan(f, { ...o, route: 'blocks' }, raw(''))
      const other = m.plan(f, o, raw('WV'))
      assert.deepEqual(
        p.fixed.map((d) => d.id),
        other.fixed.map((d) => d.id),
      )
      assert.deepEqual(
        p.chains.map((x) => x.product),
        before.chains.map((x) => x.product),
      )
      assert.deepEqual(
        p.chains.map((x) => x.aa),
        before.chains.map((x) => x.aa),
      )
      for (const b of p.fixed) assert.ok(bank.ids[b.id])
      for (const r of p.reactions) {
        assert.equal(r.fidelity, 822 / 826)
        assert.equal(r.junctions[0].end, 'AGCC')
        assert.ok(r.junctions.slice(1).every((x) => x.p === 1))
      }
      const zip = m.pack(f, o, p)
      if (process.env.REVIEW_DIR)
        writeFileSync(
          process.env.REVIEW_DIR + '/' + f.id + '-' + n + '.zip',
          zip,
        )
      n++
      chains += p.chains.length
    }
}
assert.equal(chains, 235)
console.log({ compactConfigurations: n, chains, stockChecks: 'passed' })

const { summarizeMap } = await import('../src/map.js')
const ids = bank.formats.map((f) => f.id)
const settings = new Set(bank.chains.map((r) => r.series))
for (const [subset, options, expected] of [
  [ids, settings, 34],
  [ids, ['kappa'], 20],
  [ids.filter((id) => id !== 'E22'), settings, 28],
  [['E06'], settings, 0],
  [['E02', 'E26'], ['kappa / LS'], 0],
  [m.priority.T1, settings, 24],
  [m.priority.T2, settings, 24],
  [ids, [], 0],
]) {
  const { items, rows } = summarizeMap(bank, new Set(subset), new Set(options))
  assert.equal(items.length, expected)
  assert.deepEqual(
    new Set(items.map((b) => b.id)),
    new Set(rows.flatMap((r) => r.order.map((d) => d.id).filter(Boolean))),
  )
  for (const b of items) assert.equal(b.code, bank.ids[b.id])
}
