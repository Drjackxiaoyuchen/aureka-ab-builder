// Read the existing compact catalog. A code is always scoped to the full panel.
const unique = (xs) => [...new Set(xs)]
const settings = (s) =>
  s === 'kappa' ? 'Baseline' : s.split(' / ').slice(1).join(' + ')
const seriesOf = (rows) => unique(rows.map((r) => r.series))
export function summarizeMap(panel, chosen, profiles) {
  const formats = panel.formats
    .filter((f) => chosen.has(f.id))
    .map((f) => ({ ...f, rows: f.rows.filter((r) => profiles.has(r.series)) }))
  const rows = formats.flatMap((f) => f.rows)
  const items = panel.blocks
    .flatMap((b) => {
      const uses = b.uses.filter(
        (u) => chosen.has(u.format) && profiles.has(u.series),
      )
      return uses.length
        ? [
            {
              ...b,
              uses,
              formats: unique(uses.map((u) => u.format)),
              options: unique(uses.map((u) => settings(u.series))),
            },
          ]
        : []
    })
    .sort((a, b) => a.code.localeCompare(b.code))
  const tiers = ['T1', 'T2'].map(
    (t) =>
      items.filter((b) =>
        formats.some((f) => f.tier === t && b.formats.includes(f.id)),
      ).length,
  )
  return {
    formats,
    rows,
    items,
    tiers,
    modeled: formats.filter((f) => f.rows.length).length,
  }
}
export function mountMap(root, panel, { esc, save, thumb, getStock, inspect }) {
  const all = panel.formats,
    series = seriesOf(panel.chains)
  let chosen = new Set(all.map((f) => f.id)),
    profiles = new Set(series),
    view = 'chains',
    summary
  const previews = new Map()
  const byCode = new Map(panel.blocks.map((b) => [b.code, b]))
  const codeFor = (d) => panel.ids[d.id]
  const name = (b) => b.labels.join(' / ')
  const stock = (b) => getStock().includes(b.id)
  const codeButton = (c) =>
    '<button class="sm-code ' +
    c[0] +
    '" data-donor="' +
    c +
    '" title="' +
    esc(name(byCode.get(c))) +
    '">' +
    c +
    '</button>'
  const check = (key, label, val, checked) =>
    '<label><input type="checkbox" data-' +
    key +
    '="' +
    val +
    '" ' +
    (checked ? 'checked' : '') +
    '>' +
    esc(label) +
    '</label>'
  const button = (key, value, label, on = false) =>
    '<button data-' +
    key +
    '="' +
    value +
    '" aria-pressed="' +
    on +
    '">' +
    label +
    '</button>'
  const chip = (v, label) =>
    '<div><strong>' + v + '</strong><span>' + label + '</span></div>'
  const listTable = (items) =>
    '<div class="sm-table"><table><thead><tr><th>Block</th><th>Segment</th><th>bp</th><th>Formats using this block</th><th>Inventory</th></tr></thead><tbody>' +
    items
      .map(
        (b) =>
          '<tr><td>' +
          codeButton(b.code) +
          '</td><td>' +
          esc(name(b)) +
          '</td><td>' +
          b.dna.length +
          '</td><td>' +
          b.formats.join(' · ') +
          '</td><td>' +
          (stock(b) ? 'Confirmed' : 'Unconfirmed') +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>'
  function matrix(items, formats) {
    const columns = formats.filter((f) => f.rows.length)
    const heading = columns
      .map(
        (f) =>
          '<th class="' +
          f.tier +
          '" title="' +
          esc(f.name) +
          '">' +
          f.id +
          '</th>',
      )
      .join('')
    const body = items
      .map((b) => {
        const cells = columns
          .map(
            (f) =>
              '<td class="' +
              f.tier +
              '" title="' +
              esc(b.code + ' · ' + f.id + ' ' + f.name) +
              '">' +
              (b.formats.includes(f.id)
                ? '<i class="dot-' + b.code[0] + '">●</i>'
                : '') +
              '</td>',
          )
          .join('')
        return (
          '<tr><th>' +
          codeButton(b.code) +
          '</th><td>' +
          esc(name(b)) +
          '</td><td>' +
          b.dna.length +
          '</td>' +
          cells +
          '</tr>'
        )
      })
      .join('')
    return (
      '<div class="sm-matrix"><table><thead><tr><th>Code</th><th>Segment</th><th>bp</th>' +
      heading +
      '</tr></thead><tbody>' +
      body +
      '</tbody></table></div>'
    )
  }
  function card(f) {
    const options = seriesOf(f.rows)
    const selected = options.includes(previews.get(f.id))
      ? previews.get(f.id)
      : options[0]
    const head =
      '<div class="sm-format"><img alt="" src="' +
      thumb(f.id) +
      '"><div><small>' +
      f.tier +
      ' &nbsp; / &nbsp; ' +
      f.id +
      '</small><h3>' +
      esc(f.name) +
      '</h3>'
    const start = '<article data-format-card="' + f.id + '">' + head
    if (!selected)
      return (
        start +
        '</div></div><div class="sm-pending">' +
        (f.issue
          ? 'Pending review · R1 positive CH1 and R2 negative CL are reserved. Both are excluded from stock.'
          : f.id === 'E26'
            ? 'Fc-free format · select Baseline to include it.'
            : 'Fc* supports only Baseline and LALA-PG. No selected setting applies.') +
        '</div></article>'
      )
    const rows = f.rows.filter((r) => r.series === selected)
    const fixed = (rs) =>
      unique(rs.flatMap((r) => r.order.filter((d) => d.id).map(codeFor)))
    const lines = rows
      .map(
        (r) =>
          '<div class="sm-chain"><span>' +
          esc(r.name.replace('Chain-', 'No. ')) +
          '</span>' +
          r.order
            .map((d) =>
              d.id
                ? codeButton(codeFor(d))
                : '<span class="sm-var" title="' +
                  esc(d.label) +
                  '">' +
                  esc(d.label.replaceAll(' + Linker ', ' + L')) +
                  '</span>',
            )
            .join('<i></i>') +
          '</div>',
      )
      .join('')
    // Use positions from the matching baseline chain to identify Fc replacements.
    const base = all
      .find((x) => x.id === f.id)
      .rows.filter((r) => r.series === series[0])
    const refs = unique(
      base.flatMap((r) =>
        r.order.filter((d) => d.id && /CH[23]/.test(d.label)).map(codeFor),
      ),
    )
    const variants = options
      .map((s) => {
        const substitutions = new Map()
        for (const r of f.rows.filter((r) => r.series === s)) {
          const before = base.find((x) => x.name === r.name)
          r.order.forEach((d, i) => {
            if (d.id) substitutions.set(codeFor(before.order[i]), codeFor(d))
          })
        }
        return (
          '<button class="sm-option" data-preview="' +
          series.indexOf(s) +
          '" aria-pressed="' +
          (s === selected) +
          '"><span>' +
          settings(s) +
          '</span>' +
          refs
            .map((c) => {
              const code = substitutions.get(c)
              return '<b class="' + code[0] + '">' + code + '</b>'
            })
            .join('') +
          '</button>'
        )
      })
      .join('')
    return (
      start +
      '<small>' +
      fixed(f.rows).length +
      ' unique blocks</small></div></div><div class="sm-tracks"><div class="sm-current">' +
      (f.id === 'E26' ? 'Fc-free' : settings(selected)) +
      ' · ' +
      fixed(rows).length +
      ' fixed</div>' +
      lines +
      '</div><div class="sm-options">' +
      (refs.length
        ? '<small>Fc blocks by setting</small>' + variants
        : '<small>Fc-free · no Fc blocks</small>') +
      '</div></article>'
    )
  }
  function download() {
    const table = [
      [
        'block',
        'sequence_id',
        'segment',
        'bp',
        'formats',
        'Fc_settings',
        'inventory',
      ],
      ...summary.items.map((b) => [
        b.code,
        b.id,
        name(b),
        b.dna.length,
        b.formats.join(','),
        b.options.join(' | '),
        stock(b) ? 'confirmed' : 'unconfirmed',
      ]),
    ]
    save(
      'Aureka-Ab-Builder-' + summary.items.length + '-blocks.tsv',
      table.map((row) => row.join('\t')).join('\n') + '\n',
      'text/tab-separated-values',
    )
  }
  function render() {
    const active = document.activeElement,
      focus =
        active?.closest('#stockMap') && active.tagName === 'BUTTON'
          ? Object.entries(active.dataset)[0]
          : null
    const expanded = root.querySelector('details')?.open
    summary = summarizeMap(panel, chosen, profiles)
    const { formats, items, modeled, tiers } = summary
    const n = items.length,
      base = items.filter((b) => b.code.startsWith('C')).length
    const tierPick = (t) => all.filter((f) => f.tier === t)
    const chooser = ['T1', 'T2']
      .map(
        (t) =>
          '<div><b>Tier ' +
          t[1] +
          '</b>' +
          tierPick(t)
            .map((f) =>
              check('pick', f.id + ' · ' + f.name, f.id, chosen.has(f.id)),
            )
            .join('') +
          '</div>',
      )
      .join('')
    const strip = ['C', 'X']
      .map((k) =>
        items.some((b) => b.code[0] === k)
          ? '<div class="sm-strip"><span>' +
            (k === 'C' ? 'Baseline' : 'Fc additions') +
            '</span>' +
            items
              .filter((b) => b.code[0] === k)
              .map((b) => codeButton(b.code))
              .join('') +
            '</div>'
          : '',
      )
      .join('')
    const fc = series
      .map((s, i) => check('fc', settings(s), i, profiles.has(s)))
      .join('')
    root.innerHTML =
      '<div class="sm-shell"><div class="sm-head"><div><small>COMPACT κ &nbsp; / &nbsp; TIERS 1 + 2</small><h1>Stock map</h1></div><div class="sm-actions"><button class="outline" data-reset-map>Reset</button><button class="blue" data-tsv ' +
      (n ? '' : 'disabled') +
      '>Download checklist ↓</button></div></div>' +
      '<div class="sm-board"><div class="sm-stats" aria-live="polite">' +
      chip(n, 'unique fixed blocks') +
      chip(base + ' + ' + (n - base), 'baseline + Fc additions') +
      chip(modeled + ' / ' + chosen.size, 'formats covered') +
      chip(
        items.filter((b) => stock(b)).length + ' / ' + n,
        'confirmed in stock',
      ) +
      '</div>' +
      '<div class="sm-controls"><div><b>Formats</b>' +
      [
        ['all', 'Both tiers'],
        ['T1', 'Tier 1'],
        ['T2', 'Tier 2'],
      ]
        .map(([t, label]) =>
          button(
            'tier',
            t,
            label,
            t === 'all'
              ? chosen.size === all.length
              : chosen.size === tierPick(t).length &&
                  tierPick(t).every((f) => chosen.has(f.id)),
          ),
        )
        .join('') +
      '<details ' +
      (expanded ? 'open' : '') +
      '><summary>Choose formats (' +
      chosen.size +
      ')</summary><div class="sm-chooser">' +
      chooser +
      '<div><button class="outline" data-tier="none">Clear all</button><button class="blue" data-done>Done</button></div></div></details></div>' +
      '<div><b>Fc settings</b>' +
      button('set', 'all', 'All', profiles.size === series.length) +
      button(
        'set',
        'base',
        'Baseline only',
        profiles.size === 1 && profiles.has(series[0]),
      ) +
      fc +
      '</div></div>' +
      (n
        ? '<div class="sm-stock">' +
          strip +
          '<p>Tier 1 uses ' +
          tiers[0] +
          ' blocks and Tier 2 uses ' +
          tiers[1] +
          '. They share ' +
          (tiers[0] + tiers[1] - n) +
          '. Select a block for DNA, translation, junctions and stock confirmation.</p></div>'
        : '<p class="sm-empty">Choose at least one format and a supported Fc setting to see blocks.</p>') +
      '</div>' +
      '<div class="sm-tabs">' +
      button('view', 'chains', 'Assembly map', view === 'chains') +
      button('view', 'matrix', 'Coverage', view === 'matrix') +
      button('view', 'list', 'Block list · ' + n, view === 'list') +
      '</div>' +
      (chosen.has('E06')
        ? '<p class="sm-note"><b>E06 pending</b> &nbsp; Two reserved positions are excluded from all totals.</p>'
        : '') +
      (view === 'chains'
        ? '<div class="sm-help"><span><b class="C">C</b> Baseline block</span><span><b class="X">X</b> Fc addition</span><span><b class="sm-var">V</b> Variable insert</span><span>Read each chain left to right. Select an Fc row to preview its blocks.</span></div><div class="sm-cards">' +
          formats.map(card).join('') +
          '</div>'
        : n
          ? view === 'matrix'
            ? '<p class="sm-guide">Each dot marks a format that uses the block in at least one selected setting. The shaded columns are Tier 2.</p>' +
              matrix(items, formats)
            : listTable(items)
          : '') +
      '<p class="sm-foot">One count per distinct fixed DNA sequence. Inventory confirmations come from your project. Variable inserts and backbone are separate. L denotes a linker. E16, E21 and E24 include VHH. Diagrams show architecture only. No experimental validation.</p></div>'
    if (focus)
      Array.from(root.querySelectorAll('button'))
        .find((el) => el.dataset[focus[0]] === focus[1])
        ?.focus({ preventScroll: true })
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (d.donor) return inspect(d.donor)
    if ('tsv' in d) return download()
    if ('done' in d) {
      root.querySelector('details').open = false
      return
    }
    if (d.preview) {
      const a = b.closest('article'),
        id = a.dataset.formatCard
      previews.set(id, series[+d.preview])
      a.outerHTML = card(summary.formats.find((f) => f.id === id))
      root
        .querySelector('[data-format-card="' + id + '"] [aria-pressed=true]')
        ?.focus({ preventScroll: true })
      return
    }
    if (d.tier)
      chosen = new Set(
        all
          .filter((f) => d.tier === 'all' || f.tier === d.tier)
          .map((f) => f.id),
      )
    if (d.set) profiles = new Set(d.set === 'all' ? series : [series[0]])
    if (d.view) view = d.view
    if ('resetMap' in d) {
      chosen = new Set(all.map((f) => f.id))
      profiles = new Set(series)
      previews.clear()
      view = 'chains'
      root.querySelector('details').open = false
    }
    render()
  })
  root.addEventListener('change', (e) => {
    const { pick, fc } = e.target.dataset
    const set = pick ? chosen : profiles,
      key = pick || series[+fc]
    e.target.checked ? set.add(key) : set.delete(key)
    const scroll = root.querySelector('.sm-chooser').scrollTop
    render()
    root.querySelector('.sm-chooser').scrollTop = scroll
    root
      .querySelector(
        pick ? '[data-pick="' + pick + '"]' : '[data-fc="' + fc + '"]',
      )
      .focus({ preventScroll: true })
  })
  document.addEventListener('click', (e) => {
    if (!root.hidden && !e.target.closest('details'))
      root.querySelector('details').open = false
  })
  document.addEventListener('keydown', (e) => {
    if (!root.hidden && e.key === 'Escape')
      root.querySelector('details').open = false
  })
  return render
}
