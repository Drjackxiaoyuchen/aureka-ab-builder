import matrix from '../data/pryor-s2.json'
import { endsOK, rc, assert } from './dna.js'
export const percent = (x) => (100 * x).toFixed(2) + '%'
// Pryor et al., Eqs. 1–2. Count both orientations once per junction.
export function score(ends) {
  assert(
    ends.length > 1 && endsOK(ends),
    'Overhangs must be unique, non-palindromic and non-complementary.',
  )
  const exposed = ends.flatMap((e) => [e, rc(e)])
  const n = (a, b) => matrix.counts[a][b] ?? 0
  const junctions = ends.map((end) => {
    const partner = rc(end)
    const correct = n(end, partner) + n(partner, end)
    const total = exposed.reduce((sum, x) => sum + n(end, x) + n(partner, x), 0)
    assert(total > 0, 'Missing ligation observations.')
    return { end, partner, correct, total, p: correct / total }
  })
  return { junctions, fidelity: junctions.reduce((v, j) => v * j.p, 1) }
}
export function reaction(chain) {
  const d = chain.donors
  const ends = chain.entryFeatures
    ? d.slice(1).flatMap((x) => [x.left, x.right])
    : [...d.map((x) => x.left), d.at(-1).right]
  return { name: chain.name, ...score(ends) }
}
