import m from './core.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const mono = (s) => '`' + s + '`'
const pct = m.percent
const profiles = [
  ['compact', false, 'compact'],
  ['blocks', false, 'domain'],
  ['compact', true, 'compact-options'],
  ['blocks', true, 'domain-options'],
]
for (const [route, options, key] of profiles) {
  const p = m.stockPanel(route, options)
  const base = 'stock/' + key + '/'
  mkdirSync(base, { recursive: true })
  for (const [file, s] of Object.entries(m.panelFiles(p)))
    writeFileSync(base + file, s)
  console.log(key, p.blocks.length, p.chains.length)
  const lines = [
    '# ' + (route === 'compact' ? 'Compact' : 'Domain') + ' donor sequences',
    'The ' +
      p.blocks.length +
      ' physical donors below cover 16 modeled formats ' +
      (options ? 'across supported options' : 'at baseline') +
      '. Two additional positions for E06 remain unassigned.',
    '[Stock planning](../README.md) · [DNA FASTA](donors.fasta) · [AA FASTA](payload.faa) · [Full table](fixed.tsv) · [Assembly order](chains.tsv) · [Junction evidence](junctions.tsv) · [Full segment translations](segments.tsv)',
    'Both windows are written on the sense strand. The two percentages are the lowest modeled left and right junction fractions among uses of this donor. A displayed 100% indicates no observed mismatches for that set in the reference matrix. The last column is the lowest modeled chain product, not experimental yield.',
    [
      '|Donor|Region|bp|Left|Right|Left / right|Chain|',
      '|---|---|---:|---|---|---|---:|',
      ...p.blocks.map(
        (b) =>
          '|[' +
          b.code +
          '](#' +
          b.code.toLowerCase() +
          ')|' +
          b.labels.join(' / ') +
          '|' +
          b.dna.length +
          '|' +
          mono(b.left) +
          '|' +
          mono(b.right) +
          '|' +
          pct(b.p5) +
          ' / ' +
          pct(b.p3) +
          '|' +
          pct(b.fidelity) +
          '|',
      ),
    ].join('\n'),
    '## Sequence records',
    'The first sequence is the full double-stranded donor represented by its 5′ to 3′ sense strand. The second is the translation of its complete payload codons. The last is the complete intended region in the assembled chain. Cloning flanks are never translated. Four-base junctions may split codons or include residues from a neighboring domain.',
  ]
  const code = (s) =>
    '\x60\x60\x60text\n' + s.match(/.{1,80}/g).join('\n') + '\n\x60\x60\x60'
  for (const b of p.blocks) {
    const t = b.translation
    lines.push(
      '## ' + b.code,
      '**' +
        b.labels.join(' / ') +
        '** · ' +
        mono(b.id) +
        ' · ' +
        b.dna.length +
        ' bp · ' +
        mono(b.left) +
        ' → ' +
        mono(b.right),
      'Used in ' +
        b.formats.join(', ') +
        '. Minimum junction fractions are ' +
        pct(b.p5) +
        ' on the left and ' +
        pct(b.p3) +
        ' on the right.',
      'Full donor DNA',
      code(b.dna),
      'Complete payload translation · ' +
        t.aa.length +
        ' aa. Remove both 13 nt flanks, then omit ' +
        t.skip5 +
        ' nt at the left and ' +
        t.skip3 +
        ' nt at the right.',
      code(t.aa),
    )
    const labels = new Set()
    for (const u of b.uses)
      if (!labels.has(u.label)) {
        labels.add(u.label)
        lines.push(
          'Assembled ' +
            u.label +
            ' · ' +
            u.translation.segmentAA.length +
            ' aa',
          code(u.translation.segmentAA),
        )
      }
  }
  writeFileSync(base + 'README.md', lines.join('\n\n') + '\n')
}
