import { reaction } from './fidelity.js'
import { diagram, inventory, modular, edits, variableKey } from './library.js'
import { entryIssue, assembleEntry } from './entry.js'
import { readSeq, assert } from './dna.js'
import { zipSync, strToU8 } from 'fflate'
export function plan(f, opt, raw, bank, stock = []) {
  const errors = [],
    seq = {},
    pending = []
  const problem = opt.route === 'entry' ? entryIssue(f) : f.issue
  if (problem) errors.push(problem)
  for (const k of f.inputs) {
    const input = raw[k]
    if (!input?.text?.trim()) pending.push(k)
    else
      try {
        seq[k] = readSeq(input.text, input.kind)
      } catch (e) {
        errors.push(k + ' · ' + e.message)
      }
  }
  if (errors.length) return { errors, pending, seq }
  try {
    // Temporary spacers only locate fixed boundaries. Never expose them as sequences.
    const preview = pending.length > 0
    const fields = preview
      ? Object.fromEntries(
          f.inputs.map((k, i) => [
            k,
            { aa: 'A'.repeat(101 + i), dna: 'GCT'.repeat(101 + i) },
          ]),
        )
      : seq
    const chains =
      opt.route === 'entry'
        ? assembleEntry(f, opt, fields, bank)
        : modular(f, opt, fields)
    const fixed = inventory(chains)
      .filter((d) => !d.variable)
      .map((d) => ({ ...d, stock: stock.includes(d.id) }))
    const inserts = chains.flatMap((c) =>
      c.donors
        .filter((d) => d.variable)
        .map((d) => ({
          label: d.label,
          left: d.left,
          right: d.right,
          chain: c.name,
        })),
    )
    return {
      errors,
      pending,
      seq,
      fixed,
      inserts,
      reactions: chains.map(reaction),
      chains: preview ? undefined : chains,
      orders: preview ? undefined : inventory(chains).filter((d) => d.variable),
    }
  } catch (e) {
    errors.push(e.message)
    return { errors, pending, seq }
  }
}
export function gb(name, dna, features) {
  return [
    'LOCUS       ' +
      name.padEnd(16) +
      String(dna.length).padStart(12) +
      ' bp    DNA     linear   SYN ' +
      new Date()
        .toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
        .toUpperCase()
        .replaceAll(' ', '-'),
    'DEFINITION  Aureka Ab Builder computational review cassette, no backbone.',
    'ACCESSION   ' + name,
    'VERSION     ' + name,
    'KEYWORDS    .',
    'SOURCE      synthetic DNA construct',
    '  ORGANISM  synthetic DNA construct',
    '            .',
    'FEATURES             Location/Qualifiers',
    '     source          1..' + dna.length,
    '                     /mol_type="other DNA"',
    ...features.flatMap((q) => [
      '     misc_feature    ' + (q.start + 1) + '..' + q.end,
      '                     /label="' + q.label + '"',
    ]),
    'ORIGIN',
    ...dna
      .toLowerCase()
      .match(/.{1,60}/g)
      .map(
        (s, i) =>
          String(i * 60 + 1).padStart(9) + ' ' + s.match(/.{1,10}/g).join(' '),
      ),
    '//',
    '',
  ].join('\n')
}
export const fasta = (name, s) =>
  '>' + name + '\n' + s.match(/.{1,70}/g).join('\n') + '\n'
export function design(f, opt, p) {
  return {
    // Preserve the machine-readable schema ID for existing readers.
    schema: 'aureka-scene/1',
    format: f.id,
    name: f.name,
    baseAbML: f.abml,
    options: opt,
    fcEdits: edits(f, opt),
    domains: f.molecule.chains.flatMap((c) =>
      c.domains
        .filter((d) => /^V/.test(d.type))
        .map((d) => ({
          id: d.id,
          key: variableKey(d),
          ...p.seq[variableKey(d)],
        })),
    ),
    errors: p.errors,
    pending: p.pending,
    slots: p.inserts,
    ligationModel: {
      matrix: '10.1371/journal.pone.0238592.s002',
      reactions: p.reactions,
    },
    fixed: p.fixed?.map(({ dna, ...d }) => d),
  }
}
export function pack(f, opt, p, aureka = false) {
  assert(
    p.chains && !p.errors.length && !p.pending.length,
    'Resolve the sequence and framework checks first.',
  )
  const files = {},
    save = (name, s) => (files[name] = strToU8(s))
  const all = inventory(p.chains)
  save('design.json', JSON.stringify(design(f, opt, p), null, 2))
  save('base-topology.abml', f.abml)
  save('base-topology.svg', diagram(f, false, aureka))
  save(
    'variable-donors.fasta',
    p.orders.map((d) => fasta(d.id + ' ' + d.label, d.dna)).join(''),
  )
  save(
    'fixed-parts.fasta',
    p.fixed.map((d) => fasta(d.id + ' ' + d.label, d.dna)).join(''),
  )
  if (opt.route !== 'entry')
    save(
      'fixed-payload.faa',
      p.fixed
        .map((d) => fasta(d.id + ' ' + d.label, d.translation.aa))
        .join(''),
    )
  save(
    'junction-fidelity.tsv',
    [
      'assembly\toverhang\tpartner\tcorrect\ttotal\tpair_fraction\tassembly_product',
      ...p.reactions.flatMap((r) =>
        r.junctions.map((j) =>
          [r.name, j.end, j.partner, j.correct, j.total, j.p, r.fidelity].join(
            '\t',
          ),
        ),
      ),
    ].join('\n'),
  )
  const rows = [
    [
      'assembly',
      'order',
      'part_id',
      'part',
      'class',
      'left',
      'right',
      'bp',
      'status',
      'dna',
    ],
  ]
  for (const c of p.chains) {
    save(c.name + '.gb', gb(c.name, c.product, c.features))
    save(c.name + '.faa', fasta(c.name, c.aa))
    if (c.entryFeatures)
      save(
        'entry-template.gb',
        gb(f.id + '-template', c.donors[0].dna, c.entryFeatures),
      )
    c.donors.forEach((d, i) =>
      rows.push([
        c.name,
        i + 1,
        d.id,
        d.label,
        d.variable ? 'variable' : 'fixed',
        d.left,
        d.right,
        d.dna.length,
        d.variable
          ? 'new'
          : p.fixed.find((x) => x.id === d.id).stock
            ? 'stock confirmed by user'
            : 'stock unconfirmed',
        d.dna,
      ]),
    )
  }
  save('assembly.tsv', rows.map((r) => r.join('\t')).join('\n'))
  save(
    'review.txt',
    [
      'Aureka Ab Builder | ' + f.id + ' ' + f.name,
      'Computational design only. No backbone, promoter or physical stock is supplied.',
      'Base AbML and sketch show topology. See design.json for options and domain-to-sequence mapping.',
      'Inspect sequence identity, context, linker choice, synthesis constraints and ligation fidelity before use.',
      'No expression, pairing, binding or Fc phenotype has been measured. Input domain identity is user assigned.',
      'The variable-only list assumes every matching fixed DNA part is available. Confirm exact IDs against inventory.',
      'Unconfirmed fixed parts: ' + p.fixed.filter((d) => !d.stock).length,
      opt.route === 'entry'
        ? 'Entry mode uses an intact reference cassette and flanked slot donors. Product includes tandem stops and downstream cloning sites. Reference domain features may end within codons.'
        : 'Separate chains are independent assemblies. Outer junctions AGCC and GCTT flank each ORF. GenBank omits those two external windows. Use a compatible destination. No vector is included.',
      'Donors include BsmBI flanks and shared four-base windows. Do not concatenate intact donors.',
      'Fixed donor labels describe their principal domains. Boundaries can lie inside fixed sequence.',
      'Ligation estimates use Pryor et al. Table S2, BsmBI-v2. A score of 1 means no observed mismatches in that context. It does not imply guaranteed yield.',
      'Fixed-payload translations include only complete codons of the assembled ORF within the two inclusive windows. See design.json for complete fixed segments.',
      'Unique physical parts: ' + all.length,
      'Variable donors: ' + p.orders.length,
    ].join('\n'),
  )
  return zipSync(files)
}
