import { unzipSync, strFromU8 } from 'fflate'
import { assert, translate, sites, part, endsOK, idOf, encode } from './dna.js'
import { edits, library } from './library.js'

export function loadBank(bytes) {
  const files = unzipSync(bytes)
  const read = (path) => strFromU8(files[path]).replaceAll('\r', '')
  const rows = read('reports/slot_map.tsv')
    .trim()
    .split('\n')
    .slice(1)
    .map((x) => x.split('\t'))
  const bank = {}
  for (const meta of JSON.parse(read('reports/build_manifest.json'))) {
    const id = meta.gb.match(/E\d\d/)[0],
      gb = read('vectors/' + meta.gb)
    const dna = gb
      .split('ORIGIN')[1]
      .replace(/[\d\s/]/g, '')
      .toUpperCase()
    const fasta = (ext) =>
      read('demo/' + meta.key + '_demo_' + ext + '.fa')
        .trim()
        .split('\n')
        .slice(1)
        .join('')
    const demo = fasta('product'),
      aa = fasta('protein')
    assert(
      translate(demo.slice(0, -20)) === aa + '**',
      id + ' reference translation failed',
    )
    const features = Array.from(
      gb.matchAll(/(\d+)\.\.(\d+)\s+\/label="([^"]+)"/g),
      (m) => ({ start: +m[1] - 1, end: +m[2], label: m[3] }),
    )
    const slots = [],
      ends = []
    let prev = 0,
      shift = 0
    for (const [file, , tag, label, left, right, l, r] of rows.filter(
      (x) => x[0] === meta.gb,
    )) {
      const { start, end } = features.find(
        (x) => x.label === tag + ': ' + label,
      )
      const a = start + shift,
        b =
          a +
          +l +
          +r +
          354 * label.split('+').length +
          15 * (label.split('+').length - 1)
      assert(
        dna.slice(prev, start) === demo.slice(prev + shift, a) &&
          dna.slice(end, end + 10) === demo.slice(b, b + 10),
        id + ' fixed mismatch',
      )
      assert(
        dna.slice(start - 4, start) === left &&
          dna.slice(end, end + 4) === right &&
          dna.slice(start + 1, start + 7) === 'GAGACG' &&
          dna.slice(end - 7, end - 1) === 'CGTCTC',
        id + ' BsmBI geometry mismatch',
      )
      assert((a + Number(l)) % 3 === 0, id + ' frame mismatch')
      slots.push({
        start,
        end,
        label,
        left,
        right,
        prefix: demo.slice(a, a + Number(l)),
        suffix: demo.slice(b - Number(r), b),
      })
      ends.push(left, right)
      prev = end
      shift = b - end
    }
    assert(
      dna.slice(prev) === demo.slice(prev + shift) &&
        endsOK(ends) &&
        slots.length === meta.slots,
      id + ' invalid slot map',
    )
    assert(
      sites(dna).length === ends.length,
      id + ' unexpected restriction site',
    )
    for (const p of features.filter((x) => x.label === 'E2A'))
      assert(
        translate(dna.slice(p.start, p.end)).endsWith('DVE' + 'SNPGP'),
        id + ' outdated E2A',
      )
    const f = library.find((f) => f.id === id)
    assert(
      f.inputs.slice().sort().join() ===
        [...new Set(slots.flatMap((x) => x.label.split('+')))].sort().join(),
      id + ' variable identity mismatch',
    )
    bank[id] = {
      dna,
      features: features.filter((x) => !/^OH|^stuffer|^BsmBI/.test(x.label)),
      slots,
    }
  }
  assert(
    Object.keys(bank).length === 30 && rows.length === 104,
    'Incomplete atlas',
  )
  return bank
}

export function entryIssue(f) {
  if (f.issue) return f.issue
  if (['E11', 'E14', 'E15', 'E20'].includes(f.id))
    return 'Atlas linker boundaries need review. Use separate chains for a new design with explicit linker lengths.'
  if (f.id === 'E19')
    return 'The merged slot and topology disagree on linker length. Use separate chains for the six-residue model.'
  if (f.id === 'E03')
    return 'cFAE needs separate parental antibodies. Use separate chains for parental design review.'
}
export function assembleEntry(f, opt, seq, bank) {
  const issue = entryIssue(f)
  assert(!issue, issue)
  const entry = bank[f.id],
    { slots, features } = entry
  let dna = entry.dna
  assert(opt.light === 'kappa', 'Entry light chains are fixed.')
  const changes = edits(f, opt)
  const annotated = features.map((x) => ({ ...x }))
  for (const x of changes) {
    const eu = Number(x.slice(1, -1)),
      base = eu < 341 ? 231 : 341
    const regions = annotated.filter((q) =>
      q.label.startsWith(base === 231 ? 'CH2' : 'CH3'),
    )
    assert(
      regions.length ===
        f.chains.flat().filter((d) => d.type === (base === 231 ? 'CH2' : 'CH3'))
          .length && regions.length > 0,
      'Incomplete Fc pair',
    )
    for (const q of regions) {
      const i = q.start + 3 * (eu - base)
      assert(
        i + 3 <= q.end && translate(dna.slice(i, i + 3)) === x[0],
        'Reference mismatch at ' + x,
      )
      dna = dna.slice(0, i) + encode(x.at(-1)) + dna.slice(i + 3)
      q.label = q.label.replace(' (wild type)', '') + ' ' + x
    }
  }
  assert(
    sites(dna).length === slots.length * 2,
    'Unexpected site in the edited cassette.',
  )
  const donors = [
    {
      dna,
      id: idOf(dna),
      label: changes.length ? 'Edited entry cassette' : 'Entry cassette',
      variable: false,
      left: '',
      right: '',
    },
  ]
  let prev = 0,
    product = ''
  const mapped = []
  for (const s of slots) {
    const body =
      s.prefix +
      s.label
        .split('+')
        .map((k) => seq[k].dna)
        .join(encode('GGGGS')) +
      s.suffix
    const d = part(s.label, s.left, body, s.right, true)
    donors.push(d)
    assert(
      dna.slice(s.start - 4, s.start) === s.left &&
        dna.slice(s.end, s.end + 4) === s.right,
      'Entry junction changed.',
    )
    const shift = product.length - prev
    for (const x of annotated.filter(
      (x) => x.start >= prev && x.end <= s.start,
    ))
      mapped.push({ ...x, start: x.start + shift, end: x.end + shift })
    product += dna.slice(prev, s.start)
    const start = product.length
    product += d.dna.slice(17, -17)
    mapped.push({
      label: s.label,
      start: start + s.prefix.length,
      end: product.length - s.suffix.length,
    })
    prev = s.end
  }
  const shift = product.length - prev
  for (const x of annotated.filter((x) => x.start >= prev))
    mapped.push({ ...x, start: x.start + shift, end: x.end + shift })
  product += dna.slice(prev)
  const aa = translate(product.slice(0, -20))
  assert(
    aa.endsWith('**') &&
      !aa.slice(0, -2).includes('*') &&
      !sites(product).length,
    'Review frame or Type IIS sites at the junctions.',
  )
  for (const x of mapped.filter((x) => /^V/.test(x.label)))
    assert(
      x.start % 3 === 0 &&
        translate(product.slice(x.start, x.end)) ===
          x.label
            .split('+')
            .map((k) => seq[k].aa)
            .join('GGGGS'),
      'Variable-domain mismatch.',
    )
  return [
    {
      name: 'Entry-' + f.id,
      product,
      aa: aa.slice(0, -2),
      donors,
      features: mapped,
      entryFeatures: annotated,
    },
  ]
}
