import { sha256Ascii } from '../vendor/entry.js'
const bases = 'TCAG',
  protein = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
const table = {},
  codons = {}
let i = 0
for (const x of bases)
  for (const y of bases)
    for (const z of bases) {
      const aa = protein[i++],
        triplet = x + y + z
      table[triplet] = aa
      ;(codons[aa] ??= []).push(triplet)
    }
for (const triplet of 'GCC TGC GAC GAG TTC GGC CAC ATC AAG CTG ATG AAC CCC CAG CGC AGC ACC GTG TGG TAC'.split(
  ' ',
)) {
  const aa = table[triplet]
  codons[aa] = [...new Set([triplet, ...codons[aa]])]
}
export const assert = (ok, msg) => {
  if (!ok) throw Error(msg)
}
export const idOf = (s) => sha256Ascii(s).slice(0, 16).toUpperCase()
export const rc = (s) =>
  Array.from(s, (c) => ({ A: 'T', G: 'C', C: 'G', T: 'A' })[c])
    .reverse()
    .join('')
export const sites = (s) =>
  Array.from(
    s.matchAll(/(?=(CGTCTC|GAGACG|GGTCTC|GAGACC|GAAGAC|GTCTTC))/g),
    (m) => m[1],
  )
export const translate = (s) => {
  assert(
    s.length % 3 === 0 && /^[AGCT]+$/.test(s),
    'DNA must contain complete A/C/G/T codons.',
  )
  return s
    .match(/.../g)
    .map((c) => table[c])
    .join('')
}
export function encode(aa) {
  assert(
    /^[ACDEFGHIKLMNPQRSTVWY]+$/.test(aa),
    'Use the 20 standard amino acids without stops or gaps.',
  )
  let dna = ''
  const cursor = Array(aa.length).fill(0)
  for (let i = 0, steps = 0; i < aa.length;) {
    assert(
      i >= 0 && ++steps < 50000,
      'Unable to encode cleanly. Supply reviewed coding DNA.',
    )
    const choices = codons[aa[i]]
    if (cursor[i] === choices.length) {
      cursor[i--] = 0
      dna = dna.slice(0, -3)
      continue
    }
    const offset = aa[i] === 'G' ? i % 4 : 0
    const next = choices[(cursor[i]++ + offset) % choices.length]
    const tail = dna.slice(-5) + next
    if (!sites(tail).length && !/(.)\1{5}/.test(tail)) {
      dna += next
      i++
    }
  }
  assert(translate(dna) === aa, 'Back-translation failed.')
  return dna
}
export function readSeq(raw, kind) {
  const seq = raw
    .trim()
    .replace(/^>[^\n]*\n/, '')
    .replace(/\s/g, '')
    .toUpperCase()
  assert(seq && seq.length <= 1800, 'Enter a single domain.')
  const dna = kind === 'DNA' ? seq : encode(seq)
  const aa = translate(dna)
  assert(!aa.includes('*'), 'Remove stop codons.')
  assert(
    aa.length >= 65 && aa.length <= 200,
    'Expected 65–200 residues per mature variable domain.',
  )
  assert(
    !sites(dna).length,
    'Internal Type IIS site. Review the coding sequence.',
  )
  return { dna, aa }
}
export function endsOK(ends) {
  const set = new Set()
  return ends.every((e) => {
    if (!/^[ACTG]{4}$/.test(e) || rc(e) === e || set.has(e)) return false
    set.add(e)
    set.add(rc(e))
    return true
  })
}
export function donor(left, body, right) {
  const payload = left + body + right
  assert(
    endsOK([left, right]) && !sites(payload).length,
    'Check the insert junctions for a Type IIS site or conflicting overhang.',
  )
  const dna = 'ATGCATCGTCTCA' + payload + 'TGAGACGATGCAT'
  assert(
    sites(dna).join(',') === 'CGTCTC,GAGACG',
    'Unexpected donor restriction sites.',
  )
  return dna
}
export function part(label, left, body, right, variable) {
  const dna = donor(left, body, right)
  return { label, left, right, variable, dna, id: idOf(dna) }
}
