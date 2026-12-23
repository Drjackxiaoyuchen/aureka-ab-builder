import { mountMap } from './map.js'
import { stockPanel, panelFiles } from './stock.js'
import { supported, tierOf } from './compact.js'
import { percent } from './fidelity.js'
import { zipSync, strToU8 } from 'fflate'
import {
  library,
  diagram,
  configFor,
  variableKey,
  edits,
  lengthOf,
} from './library.js'
import { loadBank } from './entry.js'
import { plan, pack, design, fasta } from './plan.js'
import { parseAbml } from '../vendor/entry.js'
const $ = (s) => document.querySelector(s),
  modal = $('#modal')
const payload = JSON.parse($('#bank').textContent),
  bank = payload
    ? loadBank(Uint8Array.from(atob(payload.zip), (c) => c.charCodeAt(0)))
    : null
const tier = (f) =>
  ({ T1: 'Tier 1', T2: 'Tier 2', PAT: 'IP review', Archive: 'Archived' })[
    payload?.tiers[f.id] || tierOf(f.id)
  ] || ''
$('#privacy').textContent = bank
  ? 'Local only · Entry bank loaded'
  : 'Local only · No uploads'
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const btn = (action, label, cls = 'outline') =>
  '<button class="' +
  cls +
  '" data-action="' +
  action +
  '">' +
  label +
  '</button>'
const tag = (s, cls = '') =>
  '<span class="tag ' + cls + '">' + esc(s) + '</span>'
const choice = (key, name, detail, checked = false, disabled = false) =>
  '<label class="choice"><input type="checkbox" data-key="' +
  key +
  '" ' +
  (checked ? 'checked ' : '') +
  (disabled ? 'disabled' : '') +
  '><span>' +
  esc(name) +
  (detail ? '<small>' + esc(detail) + '</small>' : '') +
  '</span></label>'
const seg = (key, options, value) =>
  '<div class="seg">' +
  options
    .map(
      ([k, n]) =>
        '<button data-option="' +
        key +
        '" data-value="' +
        k +
        '" class="' +
        (value === k ? 'on' : '') +
        '">' +
        n +
        '</button>',
    )
    .join('') +
  '</div>'
const select = (id, choices) =>
  '<select id="' +
  id +
  '" aria-label="' +
  id +
  '">' +
  choices.map((x) => '<option>' + esc(x) + '</option>').join('') +
  '</select>'
let aureka = false
const url = (f, mini = false) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(diagram(f, mini, aureka))
const thumbs = new Map(library.map((f) => [f.id, url(f, true)]))
const lookup = (id) => library.find((x) => x.id === id)
let f = library[0],
  opt = configFor(f, bank),
  raw = {},
  kind = 'AA',
  stock = [],
  p,
  zoom = 100,
  byFunction = false,
  filters = new Set()
function show(title, html) {
  modal.innerHTML =
    '<div class="modalTitle row"><h2>' +
    esc(title) +
    '</h2>' +
    btn('close', '×', 'bare') +
    '</div><div class="body">' +
    html +
    '</div>'
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function save(name, body, type = 'application/octet-stream') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([body], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const tests = {
  Bispecific: (x) => x.val.split('+').length === 2,
  Trispecific: (x) => x.val.split('+').length === 3,
  'Fc-free': (x) => !x.fc,
  'With Fc': (x) => x.fc,
  'Shared VL': (x) => x.common,
  'Use VHH': (x) => x.vhh,
  'Knob + hole': (x) => x.pair === 'Knob + hole',
  '2 + 1 sites': (x) => x.val === '2+1',
  '2 + 2 sites': (x) => x.val === '2+2',
  '≤ 2 chains': (x) => x.chains.length <= 2,
  'Reduce Fc': (x) => x.fc,
  'Longer half-life': (x) => x.fc && x.id !== 'E02',
}
function criteria() {
  $('#criteria').innerHTML = byFunction
    ? '<div class="function">' +
      Object.keys(tests)
        .map((k) => choice('filter:' + k, k, '', filters.has(k)))
        .join('') +
      '</div><small>Choose a match to apply these goals.</small>'
    : ''
  document
    .querySelectorAll('[data-method]')
    .forEach((b) =>
      b.classList.toggle(
        'on',
        (b.dataset.method === 'function') === byFunction,
      ),
    )
}
$('#families').innerHTML =
  select('family', ['All families', ...new Set(library.map((x) => x.family))]) +
  (bank
    ? select('priority', [
        'All tiers',
        'Tier 1',
        'Tier 2',
        'IP review',
        'Archived',
      ])
    : select('priority', ['All tiers', 'Tier 1', 'Tier 2']))
function list() {
  const q = $('#search').value.trim().toLowerCase()
  const filtered = library.filter(
    (x) =>
      (!$('#family').selectedIndex || x.family === $('#family').value) &&
      (!$('#priority')?.selectedIndex || tier(x) === $('#priority').value) &&
      (!byFunction || [...filters].every((k) => tests[k](x))) &&
      [x.id, x.name, x.pair, x.family, x.val, x.inputs.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(q),
  )
  $('#count').textContent = filtered.length + ' / ' + library.length
  let group = ''
  $('#formats').innerHTML =
    filtered
      .map((x) => {
        let head =
          x.family !== group
            ? '<div class="eyebrow group">' + esc(x.family) + '</div>'
            : ''
        group = x.family
        return (
          head +
          '<button class="item ' +
          (x === f ? 'active' : '') +
          '" data-format="' +
          x.id +
          '"><span class="thumb"><img alt="" src="' +
          thumbs.get(x.id) +
          '"></span><span><strong>' +
          esc(x.name) +
          '</strong><small>' +
          x.id +
          ' · ' +
          x.val +
          ' · ' +
          (tier(x) || x.chains.length + ' ch') +
          '</small></span></button>'
        )
      })
      .join('') ||
    '<div class="map"><p>No matching formats.</p>' +
      btn('reset', 'Clear filters', 'link') +
      '</div>'
}
function reset() {
  filters.clear()
  $('#family').selectedIndex = 0
  $('#priority').selectedIndex = 0
  $('#search').value = ''
  criteria()
  list()
}
function scene() {
  $('#scene').innerHTML =
    '<div class="title"><div class="row">' +
    tag(f.id) +
    (tier(f) ? tag(tier(f), tier(f) === 'IP review' ? 'hot' : '') : '') +
    '<span class="eyebrow">' +
    f.family +
    '</span></div><h1>' +
    esc(f.name) +
    '</h1><div class="facts"><span><b>' +
    f.val +
    '</b> binding sites</span><span><b>' +
    f.chains.length +
    '</b> unique chains</span><span><b>' +
    f.inputs.length +
    '</b> variable inputs</span></div></div>' +
    '<div class="panel"><div class="canvas"><div class="tools">' +
    btn(
      'palette',
      aureka ? 'MultiAb colors' : 'Aureka colors',
      'tool palette',
    ) +
    btn('abml', 'AbML', 'tool') +
    btn('svg', 'SVG ↓', 'tool') +
    '</div><img id="art" alt="' +
    esc(f.name) +
    ' topology" src="' +
    url(f) +
    '"><div class="zoom">' +
    btn('minus', '−', 'tool') +
    btn('fit', '100%', 'tool percent') +
    btn('plus', '+', 'tool') +
    '</div></div>' +
    '<div class="legend"><span><i></i>Specificity A</span>' +
    (f.val.includes('+') ? '<span><i class="b"></i>Specificity B</span>' : '') +
    '' +
    (f.common
      ? '<span><i class="e"></i>Shared VL</span>'
      : f.val === '1+1+1'
        ? '<span><i class="e"></i>Specificity C</span>'
        : '') +
    '<span><i class="c"></i>Constant</span>' +
    (f.fc ? '<span><i class="d"></i>Hinge</span>' : '') +
    '</div></div>' +
    '<div class="panel map"><div class="row"><h2>Chain architecture</h2>' +
    tag(f.pair) +
    '</div>' +
    f.chains
      .map(
        (chain, i) =>
          '<div class="chain"><span>C0' +
          (i + 1) +
          '</span><div class="rail">' +
          chain
            .map((d) => {
              const v = d.type.startsWith('V')
              const label = v
                ? variableKey(d)
                : d.type === 'L'
                  ? 'L' + lengthOf(d)
                  : d.type === 'CH3'
                    ? d.type +
                      (d.modifiers.includes('>')
                        ? ' K'
                        : d.modifiers.includes('@')
                          ? ' H'
                          : '')
                    : d.type
              return (
                '<b class="' +
                (v
                  ? 'v' + (d.specificity === 'ab' ? 'c' : d.specificity[0])
                  : d.type === 'H'
                    ? 'hinge'
                    : '') +
                '">' +
                label +
                '</b>'
              )
            })
            .join('') +
          '</div></div>',
      )
      .join('') +
    '<small>' +
    explain() +
    '</small></div><div id="summary"></div>'
  zoom = 100
}
function explain() {
  if (f.issue) return f.issue
  if (f.common)
    return 'Both specificities use VL.ab. Supply one compatible light chain for both arms.'
  if (f.id === 'E03')
    return 'Two parental IgGs require separate production. Review F405L and K409R on opposite parents.'
  if (f.id === 'E02')
    return 'Fc* is a purification strategy. It does not enforce heterodimer formation.'
  if (f.id === 'E12')
    return 'One heavy chain pairs with separate κ and λ light chains.'
  return 'Rows show unique encoded chains. The diagram includes repeated copies in the assembled molecule.'
}
function settings() {
  const entry = opt.route === 'entry',
    cl = f.abml.includes('CL'),
    compact = opt.route === 'compact',
    locked = compact || f.id === 'E12' || entry
  const opts = edits(f, opt)
  $('#settings').innerHTML =
    '<div class="setting"><div class="row"><h2>Framework</h2>' +
    tag(f.fc ? f.iso : 'Fc-free') +
    '</div>' +
    choice(
      'pair',
      f.pair,
      f.common
        ? f.id === 'E01'
          ? 'Shared VL · S354C / T366W paired with Y349C / T366S / L368A / Y407V'
          : 'Shared light chain · format linked'
        : f.pair === 'Knob + hole'
          ? 'S354C / T366W paired with Y349C / T366S / L368A / Y407V'
          : 'Linked to the selected topology',
      true,
      true,
    ) +
    (f.fc
      ? choice(
          'silence',
          'Reduce Fc effector activity',
          f.iso === 'IgG4'
            ? 'FALA-PG · F234A / L235A / P329G'
            : 'LALA-PG · L234A / L235A / P329G',
          opt.silence,
          f.id === 'E18',
        ) +
        choice(
          'life',
          'Extend half-life',
          f.id === 'E02'
            ? 'Fc* combination requires review'
            : 'Choose one FcRn mutation set',
          !!opt.life,
          f.id === 'E02',
        ) +
        (opt.life
          ? seg(
              'life',
              [
                ['LS', 'LS · CH3'],
                ['YTE', 'YTE · CH2'],
              ],
              opt.life,
            )
          : '')
      : '') +
    (opts.length
      ? '<div class="note">Selected EU edits · ' +
        opts.join(' / ') +
        '<br>Design goals only. Function is untested.</div>'
      : '') +
    (cl
      ? '<h3>Light-chain constant</h3>' +
        (locked
          ? '<small>' +
            (f.id === 'E12'
              ? 'κ and λ · paired by format'
              : compact
                ? 'κ · compact plan. Choose Domain for λ.'
                : 'κ · fixed in entry cassette') +
            '</small>'
          : seg(
              'light',
              [
                ['kappa', 'κ  Kappa'],
                ['lambda', 'λ  Lambda'],
              ],
              opt.light,
            ))
      : '') +
    '</div><div class="setting"><div class="row"><h2>DNA assembly</h2>' +
    tag('BsmBI') +
    '</div>' +
    (bank?.[f.id] || supported(f.id)
      ? seg(
          'route',
          [
            ...(supported(f.id) ? [['compact', 'Compact']] : []),
            ['blocks', 'Domain'],
            ...(bank?.[f.id] ? [['entry', 'Entry']] : []),
          ],
          opt.route,
        )
      : '') +
    '<small>' +
    (entry
      ? 'Fill the reference slots. Multi-chain cassettes use 2A peptides.'
      : compact
        ? 'One reaction per chain. The baseline uses the 20-donor stock plan. Fc options can require extra parts.'
        : 'Original domain split. Compare fidelity and verify the exact donor IDs before reuse.') +
    '</small>' +
    '<div id="status"></div>' +
    btn('review', 'Review DNA blocks →', 'blue full') +
    '</div>' +
    '<div class="setting" id="inputSection"><div class="row"><h2>Variable domains</h2>' +
    btn('paste', 'Paste FASTA', 'link') +
    '</div><small>Enter mature domains without leaders or stops. Choose the input alphabet first.</small>' +
    seg(
      'kind',
      [
        ['AA', 'Protein'],
        ['DNA', 'Coding DNA'],
      ],
      kind,
    ) +
    f.inputs
      .map(
        (k, i) =>
          '<div class="field"><div class="row"><b>' +
          k +
          '</b><small id="len' +
          i +
          '"></small></div><textarea spellcheck="false" aria-label="' +
          k +
          '" maxlength="2400" data-seq="' +
          k +
          '" placeholder="' +
          (kind === 'AA' ? 'Amino acid sequence' : '5′ to 3′ coding sequence') +
          '">' +
          esc(raw[k]?.text || '') +
          '</textarea></div>',
      )
      .join('') +
    (drafts.size ? btn('reuse', 'Reuse inputs from a design', 'link') : '') +
    btn('clear', 'Clear current inputs', 'link') +
    '</div>'
  update()
}
function update() {
  p = plan(f, opt, raw, bank, stock)
  const ok = !!p.chains
  f.inputs.forEach(
    (k, i) =>
      ($('#len' + i).textContent = p.seq[k]
        ? p.seq[k].aa.length + ' aa · ' + p.seq[k].dna.length + ' bp'
        : p.pending.includes(k)
          ? 'Required'
          : 'Review'),
  )
  const issues = p.errors
    .map((e) => '<div class="warn">' + esc(e) + '</div>')
    .join('')
  $('#status').innerHTML =
    issues ||
    '<div class="note">' +
      (ok
        ? 'Sequence checks passed'
        : Object.keys(p.seq).length +
          ' of ' +
          f.inputs.length +
          ' inputs supplied') +
      '<br>' +
      p.fixed.length +
      ' fixed part' +
      (p.fixed.length === 1 ? '' : 's') +
      ' · ' +
      p.inserts.length +
      ' variable slot' +
      (p.inserts.length === 1 ? '' : 's') +
      '</div>'
  if (p.reactions) {
    const worst = Math.min(...p.reactions.map((r) => r.fidelity))
    $('#status').innerHTML +=
      '<small class="' +
      (worst < 0.95 ? 'warn' : '') +
      '">Lowest modeled chain fidelity · ' +
      percent(worst) +
      (worst < 0.95 ? ' · Review junctions before use.' : '') +
      '</small>'
  }
  $('#summary').innerHTML =
    '<div class="panel map"><div class="row"><h2>Golden Gate plan</h2>' +
    btn('bank', 'Check stock ↗', 'link') +
    '</div>' +
    (issues ||
      p.inserts
        .map(
          (s) =>
            '<div class="row" style="margin:8px 0">' +
            tag(s.left) +
            '<code>' +
            s.label +
            '</code>' +
            tag(s.right) +
            '</div>',
        )
        .join('') +
        '<small>5′ and 3′ junctions · ' +
        p.fixed.filter((d) => d.stock).length +
        ' of ' +
        p.fixed.length +
        ' fixed parts confirmed in stock.</small>') +
    '</div>'
}
function review() {
  const pending = p.pending.length
  const missing = p.fixed?.filter((d) => !d.stock).length
  show(
    f.id + ' · Assembly review',
    '<h2>' +
      esc(f.name) +
      '</h2><p>' +
      esc(explain()) +
      '</p>' +
      '<p>' +
      esc(
        [
          opt.route === 'entry'
            ? 'Entry cassette'
            : opt.route === 'compact'
              ? 'Compact blocks'
              : 'Domain blocks',
          f.pair,
          ...edits(f, opt),
        ].join(' · '),
      ) +
      '</p>' +
      p.errors.map((e) => '<div class="warn">' + esc(e) + '</div>').join('') +
      (pending
        ? '<div class="note">Still needed · ' +
          p.pending.join(', ') +
          ' ' +
          btn('inputs', 'Enter sequences →', 'link') +
          '</div>'
        : '') +
      (p.fixed
        ? '<h3>Variable slots · ' +
          p.inserts.length +
          '</h3>' +
          table(
            ['Assembly', 'Domain order', '5′', '3′'],
            p.inserts.map((d) => [d.chain, d.label, d.left, d.right]),
          ) +
          '<h3>Fixed parts · ' +
          (p.fixed.length - missing) +
          ' / ' +
          p.fixed.length +
          ' in stock</h3>' +
          table(
            ['Block', 'Sequence ID', 'bp', 'Inventory'],
            p.fixed.map((d) => [
              d.label,
              d.id,
              d.dna.length,
              d.stock ? 'Confirmed' : 'Unconfirmed',
            ]),
          ) +
          (missing
            ? '<div class="warn">Confirm or prepare ' +
              missing +
              ' fixed part(s) before ordering only variable inserts. ' +
              btn('bank', 'Check inventory', 'link') +
              '</div>'
            : '')
        : '') +
      (p.chains
        ? '<h3 class="success">In silico sequence checks passed</h3><p>' +
          p.orders.length +
          ' distinct variable donors · ' +
          p.chains
            .map((c) => c.name + ' ' + c.product.length + ' bp')
            .join(' · ') +
          '</p>'
        : '') +
      reactionTable() +
      '<p>Backbone omitted. Verify linkers, pairing, sequence provenance, ligation fidelity and synthesis constraints. No functional or experimental validation.</p>' +
      '<div class="actions">' +
      btn('json', 'Design JSON') +
      btn('svg', 'Topology SVG') +
      (p.chains
        ? btn('zip', 'Download review ZIP', 'primary') +
          (!missing ? btn('order', 'Variable donors FASTA ↓', 'blue') : '')
        : '') +
      '</div>',
  )
}
function table(head, rows) {
  return (
    '<div class="table"><table><thead><tr>' +
    head.map((x) => '<th>' + esc(x) + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows
      .map(
        (r) =>
          '<tr>' + r.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>',
      )
      .join('') +
    '</tbody></table></div>'
  )
}
const panels = new Map()
let profile = 'compact',
  stockFilter = 'All',
  stockQuery = ''
function panelFor(key) {
  if (!panels.has(key))
    panels.set(
      key,
      stockPanel(
        key.startsWith('compact') ? 'compact' : 'blocks',
        key.endsWith('Plus'),
      ),
    )
  return panels.get(key)
}
function showCatalog() {
  const panel = panelFor(profile)
  const { blocks, t1, t2, overlap } = panel
  const min = Math.min(...panel.chains.map((c) => c.fidelity))
  const max = Math.max(...panel.chains.map((c) => c.fidelity))
  show(
    'Stock catalog · Tier 1 + Tier 2',
    '<div class="row"><div><h2>' +
      blocks.length +
      ' fixed donors · 16 of 17 formats</h2><p>' +
      t1 +
      ' in Tier 1 + ' +
      t2 +
      ' in Tier 2 − ' +
      overlap +
      ' shared · ' +
      blocks.reduce((s, b) => s + b.dna.length, 0).toLocaleString('en-US') +
      ' bp total</p></div>' +
      btn('mapView', 'Compact stock map', 'outline') +
      btn('stockZip', 'Download catalog ZIP ↓', 'blue') +
      '</div>' +
      '<div class="catalog-controls"><select aria-label="Stock plan" id="stockProfile">' +
      Object.entries({
        compact: 'Compact · baseline κ',
        compactPlus: 'Compact · all Fc options, κ',
        domain: 'Domain · baseline κ',
        domainPlus: 'Domain · all Fc and light options',
      })
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (k === profile ? 'selected' : '') +
            '>' +
            v +
            '</option>',
        )
        .join('') +
      '</select>' +
      '<select id="stockTier" aria-label="Stock tier">' +
      ['All', 'T1', 'T2', 'Shared', 'Unconfirmed']
        .map(
          (k) =>
            '<option ' +
            (stockFilter === k ? 'selected' : '') +
            '>' +
            k +
            '</option>',
        )
        .join('') +
      '</select>' +
      '<input id="stockSearch" aria-label="Search stock" placeholder="Filter by E01, CH3, ID or end" type="text" value="' +
      esc(stockQuery) +
      '"></div>' +
      '<div class="note"><b>Modeled BsmBI-v2 chain fidelity · ' +
      percent(min) +
      (min === max ? '' : ' to ' + percent(max)) +
      '</b><br>Separate reactions per chain. The estimates use the same data that guided compact junction selection. No measured assembly yields.</div>' +
      '<small>E06 · R1 positive CH1 and R2 negative CL are reserved pending review. Neither has a sequence or a score. E16, E21 and E24 also require VHH. The ZIP contains the entire selected plan.</small>' +
      '<details class="guide"><summary>Format coverage and assembly order</summary>' +
      table(
        ['Format', 'Variable inputs', 'Fixed donors'],
        panel.formats.map((x) => [
          x.tier + ' · ' + x.id + ' ' + x.name,
          x.inputs.join(', '),
          x.issue
            ? 'Reserved · R1 / R2'
            : [...x.ids].map((id) => panel.ids[id]).join(' '),
        ]),
      ) +
      '<p>Brackets indicate new inserts. Refer to the active design export for exact flanks.</p>' +
      table(
        ['Format', 'Chain', 'Settings', 'Order', 'Model'],
        panel.chains.map((c) => [
          c.format,
          c.name,
          c.series,
          c.order
            .map((x) => (x.id ? panel.ids[x.id] : '[' + x.label + ']'))
            .join(' → '),
          percent(c.fidelity),
        ]),
      ) +
      '</details>' +
      '<div id="catalogRows"></div><p>' +
      modelLink +
      '</p>',
  )
  stockRows()
}
const modelLink =
  '<a href="https://doi.org/10.1371/journal.pone.0238592.s002" rel="noopener noreferrer" target="_blank">Pryor et al. · Table S2</a> · Each pair uses its matched counts divided by all competing counts in the same reaction, pooling both orientations. The chain score multiplies the pair fractions. A score of 100% means no mismatches observed in that set.'
function seqCard(d) {
  const t = d.translation
  if (!t)
    return (
      '<pre>' +
      d.dna +
      '</pre><p>Entry reference with dropouts. See the assembled protein in the review ZIP after supplying all variables.</p>'
    )
  const segments = [
    ...new Map(
      (d.uses?.[0]?.translation ? d.uses : [d]).map((u) => [
        u.label,
        u.translation,
      ]),
    ).entries(),
  ]
  return (
    '<h3>Full donor · 5′ to 3′ · ' +
    d.dna.length +
    ' bp</h3><pre class="donor"><span>' +
    d.dna.slice(0, 13) +
    '</span><b>' +
    d.left +
    '</b>' +
    d.dna.slice(17, -17) +
    '<b>' +
    d.right +
    '</b><span>' +
    d.dna.slice(-13) +
    '</span></pre>' +
    '<small>Grey flanks are removed. Blue bases are shared windows. Omit ' +
    t.skip5 +
    ' nt at the left and ' +
    t.skip3 +
    ' nt at the right of the remaining payload for complete coding triplets.</small>' +
    '<h3>Translated payload · ' +
    t.aa.length +
    ' aa</h3><pre>' +
    t.aa +
    '</pre>' +
    segments
      .map(
        ([label, s]) =>
          '<details><summary>Assembled ' +
          esc(label) +
          ' · ' +
          s.segmentAA.length +
          ' aa</summary><p>The complete segment has ' +
          s.outside5 +
          ' nt supplied outside the 5′ window and ' +
          s.outside3 +
          ' nt outside the 3′ window. A donor can also extend into neighboring regions.</p><pre>' +
          s.segmentAA +
          '</pre><small>Full segment coding DNA</small><pre>' +
          s.segment +
          '</pre></details>',
      )
      .join('')
  )
}
function stockRows() {
  const panel = panelFor(profile),
    q = stockQuery.trim().toUpperCase()
  const rows = panel.blocks.filter(
    (b) =>
      (stockFilter === 'All' ||
        (stockFilter === 'Shared'
          ? b.tiers.length === 2
          : stockFilter === 'Unconfirmed'
            ? !stock.includes(b.id)
            : b.tiers.includes(stockFilter))) &&
      (panel.blocks.some((x) => x.code === q)
        ? [b.code]
        : [b.code, b.id, ...b.labels, ...b.formats, b.left, b.right]
      )
        .join(' ')
        .toUpperCase()
        .includes(q),
  )
  $('#catalogRows').innerHTML =
    '<div class="row"><h3>' +
    rows.length +
    ' matching donors</h3><small id="confirmed">' +
    panel.blocks.filter((b) => stock.includes(b.id)).length +
    ' confirmed in this plan</small></div>' +
    rows
      .map(
        (b) =>
          '<details class="stockCard"><summary><b>' +
          b.code +
          '</b><span>' +
          esc(b.labels.join(' / ')) +
          '<small>' +
          b.dna.length +
          ' bp · ' +
          b.tiers.join(' + ') +
          ' · ' +
          b.formats.length +
          ' formats</small></span><code>' +
          b.left +
          ' → ' +
          b.right +
          '</code></summary>' +
          '<div class="inside"><div class="row"><strong>' +
          b.id +
          '</strong>' +
          choice('mark:' + b.id, 'In stock', '', stock.includes(b.id)) +
          '</div><small>Confirm only a complete DNA match. Used by ' +
          b.formats.join(', ') +
          '.</small>' +
          '<div class="note">Lowest pair estimates · ' +
          b.left +
          ' ' +
          percent(b.p5) +
          ' / ' +
          b.right +
          ' ' +
          percent(b.p3) +
          ' · Lowest chain ' +
          percent(b.fidelity) +
          '</div>' +
          seqCard(b) +
          '<details><summary>Fidelity by reaction</summary>' +
          table(
            ['Format', 'Chain', 'Settings', 'Left', 'Right', 'Chain score'],
            b.uses.map((u) => [
              u.format,
              u.chain,
              u.series,
              percent(u.p5),
              percent(u.p3),
              percent(u.fidelity),
            ]),
          ) +
          '</details></div></details>',
      )
      .join('')
}
function reactionTable() {
  if (!p.reactions) return ''
  return (
    '<h3>Modeled ligation fidelity</h3>' +
    p.reactions
      .map(
        (r) =>
          '<details><summary>' +
          r.name +
          ' · ' +
          percent(r.fidelity) +
          ' · ' +
          r.junctions.length +
          ' junctions</summary>' +
          table(
            ['Window', 'Partner', 'Matched', 'Total', 'Pair'],
            r.junctions.map((j) => [
              j.end,
              j.partner,
              j.correct,
              j.total,
              percent(j.p),
            ]),
          ) +
          '</details>',
      )
      .join('') +
    '<p>' +
    modelLink +
    '</p>'
  )
}

function inventoryView() {
  show(
    'Block bank',
    btn('catalog', 'Tier 1 + 2 stock catalog ↗', 'blue') +
      '<p>Tick a part only if the exact DNA sequence is in your inventory. A different junction or Fc edit creates a different ID. Inventory is local to this session. Save it with Project.</p>' +
      (p.fixed
        ?.map(
          (d) =>
            '<label class="choice"><input type="checkbox" data-stock="' +
            d.id +
            '" ' +
            (d.stock ? 'checked' : '') +
            '><span>' +
            esc(d.label) +
            ' · ' +
            d.dna.length +
            ' bp<small>' +
            d.id +
            ' · ' +
            esc(d.uses.join(' · ')) +
            '</small></span></label><details><summary>Inspect DNA and translation</summary>' +
            seqCard(d) +
            '</details>',
        )
        .join('') ||
        '<p>Resolve the current design warnings to see fixed blocks.</p>') +
      reactionTable() +
      '<h3 id="stockCount">Inventory across designs · ' +
      stock.length +
      '</h3><pre id="stockIds">' +
      stock.join('\n') +
      '</pre><div class="actions">' +
      btn('review', 'Assembly review') +
      (p.fixed ? btn('fixed', 'Fixed FASTA ↓', 'primary') : '') +
      btn('resetstock', 'Clear inventory', 'link') +
      '</div>',
  )
}
function choose(id) {
  f = lookup(id)
  opt = configFor(f, bank)
  raw = {}
  list()
  scene()
  settings()
  $('#scene').scrollTop = 0
  $('#settings').scrollTop = 0
  modal.close()
}
const drafts = new Map()
function switchTo(id) {
  if (id !== f.id) {
    drafts.set(f.id, { raw, opt, kind })
    choose(id)
    const draft = drafts.get(id)
    if (draft) ({ raw, opt, kind } = draft)
  } else modal.close()
  if (byFunction && [...filters].every((k) => tests[k](f))) {
    if (filters.has('Reduce Fc')) opt.silence = true
    if (filters.has('Longer half-life')) opt.life = opt.life || 'LS'
  }
  settings()
}
function openProject() {
  show(
    'Local project',
    '<p>Save this format, its options, all current sequence fields and the confirmed inventory. These files contain your data. Keep them private.</p><div class="actions">' +
      btn('save', 'Save project ↓', 'primary') +
      '<input type="file" id="file" accept=".json"></div><div id="msg"></div>',
  )
}
function restore(data) {
  const x = lookup(data.id),
    o = data.opt
  if (
    !x ||
    data.version !== 1 ||
    !['AA', 'DNA'].includes(data.kind) ||
    !['entry', 'blocks', 'compact'].includes(o.route) ||
    (o.route === 'compact' && (!supported(x.id) || o.light !== 'kappa')) ||
    !['kappa', 'lambda'].includes(o.light) ||
    !['', 'LS', 'YTE'].includes(o.life) ||
    typeof o.silence !== 'boolean' ||
    !Array.isArray(data.stock) ||
    data.stock.some((k) => !/^[A-F0-9]{16}$/.test(k))
  )
    throw Error('Invalid project.')
  if (o.route === 'entry' && (!bank?.[x.id] || o.light !== 'kappa'))
    throw Error('This project requires its local entry bank.')
  if (x.id === 'E18' && !o.silence) throw Error('Inconsistent framework.')
  edits(x, o)
  const next = {}
  for (const k of x.inputs)
    if (data.raw[k]) {
      if (
        data.raw[k].kind !== data.kind ||
        typeof data.raw[k].text !== 'string' ||
        data.raw[k].text.length > 2400
      )
        throw Error('Invalid sequence field.')
      next[k] = { text: data.raw[k].text, kind: data.kind }
    }
  drafts.clear()
  f = x
  opt = { route: o.route, light: o.light, silence: o.silence, life: o.life }
  raw = next
  kind = data.kind
  stock = [...new Set(data.stock)]
  reset()
  scene()
  settings()
  modal.close()
}
function abml() {
  show(
    'AbML · Base topology',
    '<p>MultiAb parses and renders the structure. Fc and light-chain selections are stored separately in the design JSON. Custom sketches are preview-only.</p><textarea id="abmlText" maxlength="4000">' +
      esc(f.abml) +
      '</textarea><div class="actions">' +
      btn('parse', 'Preview AbML', 'primary') +
      btn('base', 'Download base AbML') +
      '</div><div id="msg"></div>',
  )
}
function parse() {
  try {
    const { molecule, diagnostics } = parseAbml($('#abmlText').value)
    const problem = diagnostics.find((d) => d.severity === 'error')
    if (
      problem ||
      !molecule.chains.length ||
      molecule.chains.flatMap((c) => c.domains).length > 80
    )
      throw Error(problem?.message || 'Use 1–80 domains.')
    $('#msg').innerHTML =
      '<img style="width:100%;height:310px" src="' +
      url({ molecule, name: 'AbML preview' }) +
      '"><p>' +
      diagnostics.map((d) => esc(d.message)).join(' · ') +
      '</p>'
  } catch (e) {
    $('#msg').textContent = e.message
  }
}
function reuse() {
  const options = [...drafts].filter(
    ([id, d]) =>
      id !== f.id &&
      d.kind === kind &&
      f.inputs.some((k) => !raw[k]?.text && d.raw[k]?.text),
  )
  show(
    'Reuse matching domains',
    '<p>Copy only empty fields with identical domain labels and input alphabet. Verify that specificity labels match your intended clones.</p>' +
      (options
        .map(([id, d]) =>
          btn(
            'copy-' + id,
            id +
              ' · ' +
              esc(lookup(id).name) +
              ' · ' +
              f.inputs
                .filter((k) => !raw[k]?.text && d.raw[k]?.text)
                .join(', '),
            'outline full',
          ),
        )
        .join('') || '<p>No compatible draft with matching inputs.</p>'),
  )
}
function paste() {
  show(
    'Paste ' + kind + ' FASTA',
    '<p>Use one record per input. Headers must start with a matching domain ID. This replaces matching fields only.</p><textarea id="records" maxlength="15000" placeholder="' +
      esc(f.inputs.map((k) => '>' + k + '\n…').join('\n')) +
      '"></textarea>' +
      btn('apply', 'Apply sequences', 'primary') +
      '<div id="msg"></div>',
  )
}
function apply() {
  try {
    const next = {},
      s = $('#records').value.trim()
    if (!s.startsWith('>')) throw Error('Start with a FASTA header.')
    for (const record of s.slice(1).split(/\n>/)) {
      const [head, ...lines] = record.split(/\r?\n/),
        k = head.trim().split(/\s/)[0],
        text = lines.join('').trim()
      if (!f.inputs.includes(k) || next[k] || !text || text.length > 2400)
        throw Error('Check header, duplicates or length for ' + k)
      next[k] = { kind, text }
    }
    Object.assign(raw, next)
    modal.close()
    settings()
  } catch (e) {
    $('#msg').textContent = e.message
  }
}
function guide() {
  show(
    'Using Aureka Ab Builder',
    '<h3>1 · Choose a format or filter by function</h3><p>Filters combine. Choose a matching architecture to load its paired domains. Each format keeps a separate draft while this page stays open. Use Project to save before reloading.</p><h3>2 · Pick framework options</h3><p>Choose effector reduction or a half-life strategy when available. Both Fc copies receive the selected EU substitutions. These are intended functions. Compact uses the Tier 1 + 2 stock plan with κ. Domain uses the original split and supports other light-chain choices. Explore Stock map for the compact donor list and chain diagrams. Stock catalog includes all splits. Separate-chain designs use a model leader and glycine/serine linkers of the indicated lengths. κ uses IGKC and λ uses IGLC2. The κ/λ entry cassette uses IGLC1 for λ.</p><h3>3 · Enter mature variable domains</h3><p>Use protein or coding DNA. The protein encoder uses a deterministic codon heuristic. It is not host optimized. Length, stop and Type IIS checks cannot identify a domain or prove pairing. A shared VL must already be compatible with both heavy chains.</p><h3>4 · Check inventory, then export</h3><p>Match exact IDs to local stock. The review ZIP contains annotated GenBank cassettes, protein FASTA, DNA donors, a placement table, and sequence-linked design JSON. The variable-only shortcut appears after confirming all fixed parts. Nothing is sent to a vendor.</p><p>Separate chain designs assume a compatible destination. Short linkers may join multiple variable domains in one donor. GGA windows are screened for identity, reverse complements and palindromes within each reaction. Ligation performance remains unmeasured.</p>' +
      btn('about', 'Sources & limits', 'link'),
  )
}
function about() {
  show(
    'Sources & limits',
    '<p>Aureka Ab Builder integrates the Aureka format atlas with the MIT-licensed parser, drawing engine and references from <a href="https://github.com/william-swl/MultiAb-toolkit" target="_blank" rel="noopener noreferrer">Weiliang Song’s MultiAb Toolkit</a> at 98ab4cf.</p><p><a href="https://doi.org/10.1080/19420862.2026.2613548" target="_blank" rel="noopener noreferrer">Brinkmann &amp; Kontermann · multispecific immunoglobulins</a> · <a href="https://www.neb.com/en-gb/products/r0739-bsmbi-v2" target="_blank" rel="noopener noreferrer">BsmBI-v2</a></p><p>Base diagrams describe topology. They do not certify matching DNA or antibody function. Sequence numbering services, binding predictions, host optimization, patent clearance and vendor submission are outside this tool.</p>' +
      (bank
        ? '<p>Local build · v1.5 priorities and corrected v2 entry cassettes. Tiers are provisional review notes only. Some architectures share identical DNA. Unresolved engineering is blocked.</p>'
        : '') +
      btn('help', 'Guide', 'link'),
  )
}
let map
function mapView(open) {
  modal.close()
  const target = $('#stockMap')
  target.hidden = !open
  document.title =
    'Aureka Ab Builder · ' + (open ? 'Stock map' : 'Antibody designer')
  document.body.classList.toggle('mapping', open)
  $('nav [data-action="home"]').classList.toggle('on', !open)
  $('nav [data-action="mapView"]').classList.toggle('on', open)
  if (open) {
    if (!map)
      map = mountMap(target, panelFor('compactPlus'), {
        esc,
        save,
        thumb: (id) => thumbs.get(id),
        getStock: () => stock,
        inspect(code) {
          profile = 'compactPlus'
          stockQuery = code
          stockFilter = 'All'
          showCatalog()
          const item = $('.stockCard')
          if (item) {
            item.open = true
            item.scrollIntoView({ block: 'start' })
          }
        },
      })
    map()
  }
  window.scrollTo(0, 0)
}
const actions = {
  mapView: () => mapView(true),
  palette: () => {
    aureka = !aureka
    document.body.classList.toggle('aureka', aureka)
    for (const item of library) thumbs.set(item.id, url(item, true))
    list()
    scene()
    update()
  },
  home: () => {
    mapView(false)
    $('#scene').scrollTop = 0
    window.scrollTo(0, 0)
  },
  atlas: () =>
    show(
      'Format atlas · ' + library.length,
      '<div class="gallery">' +
        library
          .map(
            (x) =>
              '<button class="card" data-format="' +
              x.id +
              '"><img alt="" src="' +
              thumbs.get(x.id) +
              '">' +
              esc(x.name) +
              '<small>' +
              x.id +
              ' · ' +
              x.val +
              ' ' +
              tier(x) +
              '</small></button>',
          )
          .join('') +
        '</div>',
    ),
  catalog: showCatalog,
  stockZip: () =>
    save(
      'Aureka-' + profile + '-stock.zip',
      zipSync(
        Object.fromEntries(
          Object.entries(panelFiles(panelFor(profile))).map(([k, v]) => [
            k,
            strToU8(v),
          ]),
        ),
      ),
      'application/zip',
    ),
  bank: inventoryView,
  review,
  help: guide,
  about,
  close: () => modal.close(),
  reset,
  project: openProject,
  reuse,
  paste,
  apply,
  parse,
  abml,
  clear: () => {
    raw = {}
    settings()
  },
  resetstock: () => {
    stock = []
    update()
    inventoryView()
  },
  inputs: () => {
    modal.close()
    $('#inputSection').scrollIntoView()
    $('[data-seq]').focus()
  },
  save: () =>
    save(
      f.id + '.ab-builder.json',
      JSON.stringify({ version: 1, id: f.id, raw, opt, kind, stock }, null, 2),
    ),
  base: () => save(f.id + '.abml', f.abml),
  svg: () => save(f.id + '.svg', diagram(f, false, aureka), 'image/svg+xml'),
  json: () =>
    save(f.id + '.design.json', JSON.stringify(design(f, opt, p), null, 2)),
  zip: () =>
    save(f.id + '-review.zip', pack(f, opt, p, aureka), 'application/zip'),
  order: () =>
    save(
      f.id + '-variable.fasta',
      p.orders.map((d) => fasta(d.id + ' ' + d.label, d.dna)).join(''),
    ),
  fixed: () =>
    save(
      f.id + '-fixed.fasta',
      p.fixed.map((d) => fasta(d.id + ' ' + d.label, d.dna)).join(''),
    ),
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (!button) return
  const { format, method, action, option, value } = button.dataset
  if (format) {
    if (document.body.classList.contains('mapping')) mapView(false)
    switchTo(format)
    if (innerWidth < 921) $('#scene').scrollIntoView()
    return
  }
  if (method) {
    byFunction = method === 'function'
    criteria()
    list()
    return
  }
  if (option) {
    if (option === 'kind') {
      if (value === kind) return
      if (
        Object.values(raw).some((r) => r.text.trim()) &&
        !confirm('Switch input alphabet and clear the current sequence fields?')
      )
        return
      kind = value
      raw = {}
    } else {
      opt[option] = value
      if (option === 'route') opt.light = 'kappa'
    }
    settings()
    return
  }
  if (['plus', 'minus', 'fit'].includes(action)) {
    zoom =
      action === 'fit'
        ? 100
        : Math.max(50, Math.min(180, zoom + (action === 'plus' ? 10 : -10)))
    $('#art').style.transform = 'scale(' + zoom / 100 + ')'
    $('.percent').textContent = zoom + '%'
    return
  }
  if (action?.startsWith('copy-')) {
    const from = drafts.get(action.slice(5))
    for (const k of f.inputs)
      if (!raw[k]?.text && from.raw[k]?.text) raw[k] = { ...from.raw[k] }
    modal.close()
    settings()
    return
  }
  actions[action]?.()
})
document.addEventListener('input', (e) => {
  const t = e.target
  if (t.id === 'stockSearch') {
    stockQuery = t.value
    stockRows()
  }
  if (t.id === 'search') list()
  if (t.dataset.seq) {
    raw[t.dataset.seq] = { kind, text: t.value }
    update()
  }
})
document.addEventListener('change', async (e) => {
  const t = e.target,
    { key, stock: id } = t.dataset
  if (t.id === 'stockTier') {
    stockFilter = t.value
    stockRows()
  }
  if (t.id === 'stockProfile') {
    profile = t.value
    stockFilter = 'All'
    stockQuery = ''
    showCatalog()
  }
  if (key?.startsWith('mark:')) {
    const code = key.slice(5)
    stock = t.checked
      ? [...new Set([...stock, code])]
      : stock.filter((x) => x !== code)
    $('#confirmed').textContent =
      panelFor(profile).blocks.filter((b) => stock.includes(b.id)).length +
      ' confirmed in this plan'
    update()
    return
  }
  if (t.id === 'family' || t.id === 'priority') list()
  if (key?.startsWith('filter:')) {
    const name = key.slice(7)
    if (t.checked) filters.add(name)
    else filters.delete(name)
    list()
  } else if (key === 'life' || key === 'silence') {
    opt[key] = key === 'life' ? (t.checked ? 'LS' : '') : t.checked
    settings()
  }
  if (id) {
    stock = t.checked
      ? [...new Set([...stock, id])]
      : stock.filter((x) => x !== id)
    update()
    $('#stockCount').textContent = 'Inventory across designs · ' + stock.length
    $('#stockIds').textContent = stock.join('\n')
  }
  if (t.id === 'file' && t.files.length)
    try {
      if (t.files[0].size > 1000000) throw Error('File too large.')
      restore(JSON.parse(await t.files[0].text()))
    } catch (err) {
      $('#msg').textContent = err.message
    }
})
criteria()
list()
scene()
settings()

modal.addEventListener('close', () => {
  if (!$('#stockMap').hidden) map()
})
if (
  document.body.hasAttribute('data-start-map') ||
  location.hash === '#stock-map'
)
  mapView(true)
