import { assert } from './dna.js'
export const priority = {
  T1: 'E01 E02 E03 E04 E05 E14 E15 E16 E19 E20 E21'.split(' '),
  T2: 'E06 E11 E22 E24 E25 E26'.split(' '),
}
export const tierOf = (id) =>
  Object.keys(priority).find((k) => priority[k].includes(id))
export const supported = (id) => !!tierOf(id) && id !== 'E06'
// Share hinge/CH2 and CH3 independently. The scFc doublet uses a single
// longer run up to its final CH3 to avoid duplicate junctions in one reaction.
export function compactRuns(blocks) {
  const runs = []
  const finalFc = blocks.findLastIndex((b) => b.label.startsWith('CH3'))
  for (const [i, b] of blocks.entries()) {
    const tail = runs.at(-1)
    if (
      !b.variable &&
      tail &&
      !tail.variable &&
      i !== finalFc &&
      !(b.label === 'H' && !tail.label.includes('CH3'))
    ) {
      tail.dna += b.dna
      tail.label += ' + ' + b.label
    } else runs.push({ ...b })
  }
  return runs
}
// Offsets are from the relevant fixed run edge to the nearest edge of its four-base window.
// Coordinates chosen jointly in the baseline 16-format panel, never from a clone.
export function windowFor(runs, i) {
  const useLeft = runs[i + 1].variable
  const idx = useLeft ? i : i + 1
  const label = runs[idx].label
  const second =
    label === 'Linker 15' && runs.slice(0, idx).some((b) => b.label === label)
  if (useLeft) {
    if (label === 'Leader') return [2, 'CACA']
    if (second) return [9, 'AGGG']
    const n = label.match(/Linker (\d+)$/)?.[1]
    const window = {
      10: [6, 'AGGG'],
      15: [1, 'GTAG'],
      16: [4, 'GTAG'],
      20: [3, 'TGGA'],
      38: [0, 'CGGT'],
    }[n]
    assert(window, 'Undefined compact right edge.')
    return window
  }
  if (label.startsWith('CH3')) return [-18, 'ATCA']
  if (label.startsWith('CH1')) return [8, 'CAAG']
  if (label.startsWith('CL kappa')) return [1, 'GCAC']
  if (label.startsWith('H +')) return [4, 'CCAA']
  assert(label.startsWith('Linker '), 'Undefined compact left edge.')
  return second ? [5, 'TGGA'] : [2, 'CGGT']
}
