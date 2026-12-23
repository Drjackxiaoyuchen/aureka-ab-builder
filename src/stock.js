import { library, configFor, modular } from './library.js'
import { tierOf, supported } from './compact.js'
import { reaction } from './fidelity.js'
import { assert } from './dna.js'

export function stockPanel(route = 'compact', allOptions = false) {
  const formats = [],
    records = new Map(),
    chains = []
  const selected = library
    .filter((f) => tierOf(f.id))
    .sort(
      (a, b) =>
        tierOf(a.id).localeCompare(tierOf(b.id)) || a.id.localeCompare(b.id),
    )
  for (const f of selected) {
    const fmt = {
      id: f.id,
      tier: tierOf(f.id),
      name: f.name,
      inputs: f.inputs,
      issue: f.issue,
      ids: new Set(),
      rows: [],
    }
    formats.push(fmt)
    if (!supported(f.id)) continue
    // A spacer defines variable locations only. It is discarded before catalog output.
    const mock = Object.fromEntries(
      f.inputs.map((k, i) => [
        k,
        { aa: 'A'.repeat(99 + i), dna: 'GCT'.repeat(99 + i) },
      ]),
    )
    for (const silence of allOptions && f.fc ? [false, true] : [false])
      for (const life of allOptions && f.fc && f.id !== 'E02'
        ? ['', 'LS', 'YTE']
        : [''])
        for (const light of allOptions &&
        route === 'blocks' &&
        f.abml.includes('CL')
          ? ['kappa', 'lambda']
          : ['kappa']) {
          const opt = { ...configFor(f), route, silence, life, light }
          const series = [light, silence ? 'LALA-PG' : '', life]
            .filter(Boolean)
            .join(' / ')
          for (const c of modular(f, opt, mock)) {
            const r = reaction(c),
              row = { ...r, format: f.id, tier: fmt.tier, series, order: [] }
            const prob = (e) => r.junctions.find((j) => j.end === e).p
            for (const d of c.donors) {
              if (d.variable) {
                row.order.push({ label: d.label, left: d.left, right: d.right })
                continue
              }
              if (!records.has(d.id))
                records.set(d.id, {
                  ...d,
                  uses: [],
                  formats: [],
                  labels: [],
                  tiers: [],
                })
              const block = records.get(d.id)
              assert(
                block.dna === d.dna &&
                  block.translation.aa === d.translation.aa &&
                  block.translation.coding === d.translation.coding,
                'Conflicting fixed record.',
              )
              for (const [a, x] of [
                [block.formats, f.id],
                [block.labels, d.label],
                [block.tiers, fmt.tier],
              ])
                if (!a.includes(x)) a.push(x)
              block.uses.push({
                format: f.id,
                series,
                chain: c.name,
                label: d.label,
                translation: d.translation,
                p5: prob(d.left),
                p3: prob(d.right),
                fidelity: r.fidelity,
              })
              row.order.push({
                id: d.id,
                label: d.label,
                left: d.left,
                right: d.right,
              })
              fmt.ids.add(d.id)
            }
            chains.push(row)
            fmt.rows.push(row)
          }
        }
  }
  const blocks = [...records.values()]
  const baseline = allOptions ? stockPanel(route).ids : {}
  let extra = 0
  const ids = Object.fromEntries(
    blocks.map((b, i) => [
      b.id,
      baseline[b.id] ||
        (allOptions
          ? (route === 'compact' ? 'X' : 'Y') + String(++extra).padStart(2, '0')
          : (route === 'compact' ? 'C' : 'D') + String(i + 1).padStart(2, '0')),
    ]),
  )
  for (const b of blocks) {
    b.code = ids[b.id]
    for (const k of ['p5', 'p3', 'fidelity'])
      b[k] = Math.min(...b.uses.map((u) => u[k]))
  }
  const t1 = blocks.filter((b) => b.tiers.includes('T1')).length,
    t2 = blocks.filter((b) => b.tiers.includes('T2')).length
  return {
    formats,
    chains,
    blocks,
    ids,
    t1,
    t2,
    overlap: t1 + t2 - blocks.length,
    route,
  }
}

const tsv = (header, rows) =>
  [header, ...rows].map((row) => row.join('\t')).join('\n') + '\n'
const fa = (id, seq) =>
  '>' + id + '\n' + seq.match(/.{1,70}/g).join('\n') + '\n'
export function panelFiles(panel) {
  const { blocks, chains, formats, ids } = panel
  return {
    'fixed.tsv': tsv(
      [
        'code',
        'sequence_id',
        'segment_labels',
        'tiers',
        'formats',
        'bp',
        'left_window',
        'right_window',
        'min_left_fraction',
        'min_right_fraction',
        'min_chain_product',
        'full_donor_5to3',
        'payload_including_windows',
        'payload_skip5_nt',
        'payload_skip3_nt',
        'complete_codon_dna',
        'translated_payload_aa',
      ],
      blocks.map((b) => [
        b.code,
        b.id,
        b.labels.join(' / '),
        b.tiers,
        b.formats,
        b.dna.length,
        b.left,
        b.right,
        b.p5,
        b.p3,
        b.fidelity,
        b.dna,
        b.dna.slice(13, -13),
        b.translation.skip5,
        b.translation.skip3,
        b.translation.coding,
        b.translation.aa,
      ]),
    ),
    'donors.fasta': blocks
      .map((b) =>
        fa(
          b.code +
            ' ' +
            b.id +
            ' ' +
            b.left +
            '-' +
            b.right +
            ' ' +
            b.labels.join(' / '),
          b.dna,
        ),
      )
      .join(''),
    'payload.faa': blocks
      .map((b) =>
        fa(
          b.code + ' ' + b.id + ' complete payload codons only',
          b.translation.aa,
        ),
      )
      .join(''),
    'segments.tsv': tsv(
      [
        'code',
        'sequence_id',
        'format',
        'tier',
        'chain',
        'settings',
        'segment_label',
        'left_p',
        'right_p',
        'chain_product',
        'segment_nt_outside_5',
        'segment_nt_outside_3',
        'segment_cds',
        'segment_aa',
      ],
      blocks.flatMap((b) =>
        b.uses.map((u) => [
          b.code,
          b.id,
          u.format,
          tierOf(u.format),
          u.chain,
          u.series,
          u.label,
          u.p5,
          u.p3,
          u.fidelity,
          u.translation.outside5,
          u.translation.outside3,
          u.translation.segment,
          u.translation.segmentAA,
        ]),
      ),
    ),
    'formats.tsv': tsv(
      [
        'format',
        'tier',
        'name',
        'unique_inputs',
        'status',
        'fixed_codes',
        'reserved_positions',
      ],
      formats.map((f) => [
        f.id,
        f.tier,
        f.name,
        f.inputs,
        f.issue || 'modeled',
        Array.from(f.ids, (k) => ids[k]),
        f.id === 'E06' ? 'R1 CH1 positive / R2 CL negative' : '',
      ]),
    ),
    'chains.tsv': tsv(
      [
        'format',
        'tier',
        'chain',
        'settings',
        'block_order',
        'junctions',
        'assembly_product',
      ],
      chains.map((c) => [
        c.format,
        c.tier,
        c.name,
        c.series,
        c.order
          .map((d) => (d.id ? ids[d.id] : '[' + d.label + ']'))
          .join(' -> '),
        c.junctions.map((j) => j.end),
        c.fidelity,
      ]),
    ),
    'junctions.tsv': tsv(
      [
        'format',
        'tier',
        'chain',
        'settings',
        'window',
        'reverse_complement',
        'matched_count',
        'total_count',
        'pair_fraction',
        'chain_product',
      ],
      chains.flatMap((c) =>
        c.junctions.map((j) => [
          c.format,
          c.tier,
          c.name,
          c.series,
          j.end,
          j.partner,
          j.correct,
          j.total,
          j.p,
          c.fidelity,
        ]),
      ),
    ),
    'review.txt':
      [
        'Aureka Ab Builder · ' +
          (panel.route === 'compact' ? 'Compact' : 'Domain') +
          ' stock design · ' +
          blocks.length +
          ' distinct fixed donor sequences.',
        '16 modeled formats. E06 positions R1 (positive CH1) and R2 (negative CL) remain unassigned and excluded.',
        'Use one independent assembly per chain. A common window pair can occur on alternative donors. Do not pool the catalog.',
        'All sequences are computational references. Confirm actual inventory by complete donor identity. Destination backbone excluded.',
        'Full donor DNA includes BsmBI flanks and both junction windows. For the translated payload, remove 13 bp on each end, then skip the indicated payload bases. Only whole ORF codons are translated. See segments.tsv for the assembled domain translation including bases on neighboring donors.',
        'For E16, E21 and E24 include VHH. Merged slots and junction sequence context can change the insert list. Read chains.tsv.',
        'Pryor et al., PLOS ONE 2020, S2 BsmBI-v2 counts https://doi.org/10.1371/journal.pone.0238592.s002 (CC BY 4.0).',
        'Pair fraction = both matched orientations divided by all counts in those two rows restricted to the reaction ends and reverse complements. Chain score = product of pair fractions. The same matrix informed compact window selection. Not independent validation or a yield prediction.',
        'Review design and synthesis constraints before ordering. https://github.com/Drjackxiaoyuchen/aureka-ab-builder/tree/main/stock',
      ].join('\n') + '\n',
  }
}
