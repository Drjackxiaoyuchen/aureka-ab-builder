import { compactRuns, windowFor, supported } from './compact.js'
import catalog from './catalog.json'
import {
  parseAbml,
  renderAbmlSvg,
  HEAVY_REFERENCES,
  LIGHT_REFERENCES,
  referenceEuPosition,
} from '../vendor/entry.js'
import { assert, encode, translate, part, sites, endsOK } from './dna.js'

export const recipes = {
  LALAPG: ['L234A', 'L235A', 'P329G'],
  FALAPG: ['F234A', 'L235A', 'P329G'],
  LS: ['M428L', 'N434S'],
  YTE: ['M252Y', 'S254T', 'T256E'],
  knob: ['S354C', 'T366W'],
  hole: ['Y349C', 'T366S', 'L368A', 'Y407V'],
}
const unresolved = {
  E06: 'Charge-pair substitutions are unspecified.',
  E07: 'Charge-pair substitutions are unspecified.',
  E08: 'The relocated Fab disulfide is unspecified.',
  E09: 'Fab charge pairs and Fc pairing are unresolved.',
  E10: 'TCR constants are shown as X domains only.',
  E13: 'Species-specific constant regions are unresolved.',
  E18: 'Fab charge-pair substitutions are unspecified.',
  E28: 'The DART terminal disulfide requires a defined sequence.',
}
export const variableKey = (d) => d.type + '.' + d.specificity
export const lengthOf = (d) =>
  Number(d.commentGroups.flat().find((x) => x.key === 'LENGTH')?.value)
const signature = (domains) =>
  domains
    .map((d) => [
      d.type,
      d.specificity,
      d.modifiers,
      d.commentGroups.flat().map((x) => x.value),
    ])
    .map((x) => JSON.stringify(x))
    .join('/')
export const library = catalog.map((f) => {
  const { molecule, diagnostics } = parseAbml(f.abml)
  assert(
    !diagnostics.some((d) => d.severity === 'error'),
    'Invalid format ' + f.id,
  )
  const chains = [
    ...new Map(
      molecule.chains.map((c) => [signature(c.domains), c.domains]),
    ).values(),
  ]
  const domains = chains.flat()
  const inputs = [
    ...new Set(domains.filter((d) => /^V/.test(d.type)).map(variableKey)),
  ]
  const fc = domains.some((d) => d.type === 'CH2')
  const pair = f.abml.includes('CH3>')
    ? 'Knob + hole'
    : f.id === 'E03'
      ? 'cFAE'
      : f.id === 'E02'
        ? 'Fc* selection'
        : fc
          ? 'Symmetric Fc'
          : 'Fc-free'
  return {
    ...f,
    molecule,
    chains,
    inputs,
    fc,
    pair,
    issue: unresolved[f.id],
    iso: f.id === 'M02' ? 'IgG4' : 'IgG1',
    common: inputs.includes('VL.ab'),
    vhh: inputs.some((x) => x.startsWith('VHH')),
  }
})
// Keep MultiAb layout, glyphs, interfaces and bonds identical across palettes.
const palette = {
  '#3072cb': '#303bff',
  '#2b6ec9': '#0000ff',
  '#205bb3': '#0000b9',
  '#1d5392': '#00008b',
  '#c2e5ff': '#9fffff',
  '#92c7ec': '#00ffff',
  '#548cb6': '#008eac',
  '#ffa55c': '#ff4141',
  '#ff8a45': '#ff0000',
  '#f77835': '#c90000',
  '#b75b2d': '#a00000',
  '#ffe4d2': '#fff0a2',
  '#ffc7a4': '#ffd700',
  '#c18b70': '#b69300',
  '#482619': '#ffffff',
  '#a3e1d0': '#c0c0c0',
  '#347766': '#808080',
  '#9fd8ce': '#c0c0c0',
  '#0d9488': '#808080',
}
export function diagram(f, sketch = false, aureka = false) {
  const svg = renderAbmlSvg(f.molecule, {
    sketch,
    transparent: true,
    labels: !sketch,
    chainLabels: false,
    glycans: false,
    title: f.name,
  })
  return aureka
    ? svg.replace(
        /#[0-9a-f]{6}\b/gi,
        (hex) => palette[hex.toLowerCase()] || hex,
      )
    : svg
}
export function configFor(f, bank) {
  return {
    route: supported(f.id) ? 'compact' : bank?.[f.id] ? 'entry' : 'blocks',
    light: 'kappa',
    silence: f.id === 'E18',
    life: '',
  }
}
export function edits(f, opt) {
  assert(f.fc || (!opt.silence && !opt.life), 'Fc settings require an Fc.')
  assert(['', 'YTE', 'LS'].includes(opt.life), 'Unknown Fc setting.')
  assert(
    !(f.id === 'E02' && opt.life),
    'Fc* combinations require separate review.',
  )
  return [
    ...(opt.silence ? recipes[f.iso === 'IgG4' ? 'FALAPG' : 'LALAPG'] : []),
    ...(recipes[opt.life] || []),
  ]
}
function segment(f, d, opt) {
  const type = d.type
  if (/^V/.test(type)) return { label: variableKey(d), variable: true }
  if (type === 'L') {
    const n = lengthOf(d)
    assert(n > 0, 'Missing linker length.')
    return {
      label: 'Linker ' + n,
      aa: 'GGGGS'.repeat(Math.ceil(n / 5)).slice(0, n),
    }
  }
  if (type === 'CL') {
    const lc = f.id === 'E12' ? (d.id === 14 ? 'lambda' : 'kappa') : opt.light
    return { label: 'CL ' + lc, aa: LIGHT_REFERENCES[lc].sequence }
  }
  let aa = HEAVY_REFERENCES[f.iso][type]?.sequence
  assert(aa, 'Undefined domain ' + type)
  const changes = edits(f, opt).filter(
    (x) => (Number(x.slice(1, -1)) < 340 ? 'CH2' : 'CH3') === type,
  )
  if (type === 'CH3') {
    if (d.modifiers.includes('>')) changes.push(...recipes.knob)
    if (d.modifiers.includes('@')) changes.push(...recipes.hole)
    if (f.id === 'E02' && d.id === 12) changes.push('H435R', 'Y436F')
    if (f.id === 'E03') changes.push(d.id === 5 ? 'F405L' : 'K409R')
  }
  if (type === 'H') {
    if (f.id === 'M02') changes.push('S228P')
    if (f.id === 'M04') changes.push('C220S')
    if (f.id === 'M03') aa = aa.slice(0, 5)
  }
  for (const x of changes) {
    const idx = [...aa].findIndex(
      (_, i) => referenceEuPosition(f.iso, type, i) === Number(x.slice(1, -1)),
    )
    assert(aa[idx] === x[0], 'EU reference mismatch at ' + x)
    aa = aa.slice(0, idx) + x.at(-1) + aa.slice(idx + 1)
  }
  return { label: [type, ...changes].join(' '), aa }
}
// Junctions move within the fixed neighbour only. A change of clone must
// never change the sequence, identity or ends of a stocked fixed donor.
function splitBlocks(segments) {
  const groups = []
  for (const s of segments) {
    const last = groups.at(-1)
    if (s.label.startsWith('Linker') && s.aa.length < 10 && last?.variable)
      last.push(s)
    else if (
      s.variable &&
      last?.variable &&
      last.at(-1).label.startsWith('Linker')
    )
      last.push(s)
    else if (s.label === 'H' && s.aa.length === 5) last.push(s)
    else groups.push(Object.assign([s], { variable: !!s.variable }))
  }
  return groups.map((g) => ({
    label: g.map((x) => x.label).join(' + '),
    variable: g.variable,
    dna: g.map((x) => x.dna).join(''),
  }))
}
export function modular(f, opt, seq) {
  assert(!f.issue, f.issue)
  return f.chains.map((domains, index) => {
    const parts = [
      { label: 'Leader', aa: 'MGWSCIILFLVATATGVHS' },
      ...domains.map((d) => segment(f, d, opt)),
    ]
    for (const p of parts) p.dna = p.variable ? seq[p.label].dna : encode(p.aa)
    const merged = opt.route === 'compact'
    if (merged)
      assert(
        supported(f.id) && opt.light === 'kappa',
        'Compact stock requires a supported format and κ constants.',
      )
    const simple = splitBlocks(parts)
    const blocks = merged ? compactRuns(simple) : simple
    const product = blocks.map((b) => b.dna).join('') + 'TGATAA'
    const aa = parts.map((p) => (p.variable ? seq[p.label].aa : p.aa)).join('')
    assert(translate(product) === aa + '**', 'Chain translation mismatch.')
    assert(
      !sites(product).length,
      'Type IIS site spans a junction. Review sequence boundaries.',
    )
    const full = 'AGCC' + product + 'GCTT',
      ends = ['AGCC', 'GCTT'],
      cuts = [0]
    let pos = 4
    for (let j = 0; j < blocks.length - 1; j++) {
      const b = blocks[j],
        next = blocks[j + 1]
      pos += b.dna.length
      const usePrev = next.variable
      const limit = Math.min(18, (usePrev ? b : next).dna.length / 2 - 4)
      let cut
      if (merged) {
        const [offset, want] = windowFor(blocks, j)
        cut = usePrev ? pos - 4 - offset : pos + offset
        assert(
          full.slice(cut, cut + 4) === want && endsOK([...ends, want]),
          'Compact junction conflict.',
        )
        ends.push(want)
      } else
        for (let k = 0; k <= limit; k++) {
          const at = usePrev ? pos - 4 - k : pos + k,
            e = full.slice(at, at + 4)
          if (/[GC]/.test(e) && /[AT]/.test(e) && endsOK([...ends, e])) {
            cut = at
            ends.push(e)
            break
          }
        }
      assert(
        cut,
        'No distinct fixed junction available. Review the linker or use the entry bank.',
      )
      cuts.push(cut)
    }
    cuts.push(full.length - 4)
    let startOfRun = 4
    const donors = blocks.map((b, i) => {
      const d = part(
        b.label,
        full.slice(cuts[i], cuts[i] + 4),
        full.slice(cuts[i] + 4, cuts[i + 1]),
        full.slice(cuts[i + 1], cuts[i + 1] + 4),
        b.variable,
      )
      assert(cuts[i + 1] >= cuts[i] + 4, 'Overlapping junctions.')
      if (!b.variable) {
        // Complete translated codons inside the shared-window payload.
        // Terminal tags, stops and partial codons are excluded.
        const a = Math.max(4, cuts[i]),
          z = Math.min(4 + product.length - 6, cuts[i + 1] + 4)
        const first = a + ((3 - ((a - 4) % 3)) % 3),
          last = z - ((z - 4) % 3)
        const coding = full.slice(first, last)
        const runEnd = startOfRun + b.dna.length
        d.translation = {
          coding,
          aa: translate(coding),
          skip5: first - cuts[i],
          skip3: cuts[i + 1] + 4 - last,
          segment: b.dna,
          segmentAA: translate(b.dna),
          outside5: Math.max(0, cuts[i] - startOfRun),
          outside3: Math.max(0, runEnd - cuts[i + 1] - 4),
        }
      }
      startOfRun += b.dna.length
      return d
    })
    const rebuilt =
      donors.map((d) => d.dna.slice(13, -17)).join('') + donors.at(-1).right
    assert(rebuilt === full, 'GGA reconstruction failed.')
    let start = 0
    const features = parts.map((p) => ({
      label: p.label,
      start,
      end: (start += p.dna.length),
    }))
    return { name: 'Chain-' + (index + 1), product, aa, donors, features }
  })
}
export function inventory(chains) {
  const unique = new Map()
  for (const c of chains)
    for (const d of c.donors) {
      if (!unique.has(d.id)) unique.set(d.id, { ...d, uses: [] })
      const group = unique.get(d.id)
      assert(group.dna === d.dna, 'Block identity conflict.')
      group.uses.push(c.name + ' / ' + d.label)
    }
  return [...unique.values()]
}
