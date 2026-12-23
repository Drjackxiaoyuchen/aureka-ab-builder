import { buildSync } from 'esbuild'
import fs from 'node:fs'
const read = (f) => fs.readFileSync(f, 'utf8')
const fonts = ['ibm-plex-sans', 'ibm-plex-mono', 'spectral']
const fontCss = fonts
  .map((name, i) =>
    (i === 0 ? [400, 500, 600] : i === 1 ? [400] : [600])
      .map((weight) => {
        const file =
          'node_modules/@fontsource/' +
          name +
          '/files/' +
          name +
          '-latin-' +
          weight +
          '-normal.woff2'
        return (
          '@font-face{font-family:' +
          name +
          ';font-style:normal;font-weight:' +
          weight +
          ';src:url(data:font/woff2;base64,' +
          fs.readFileSync(file).toString('base64') +
          ') format("woff2")}'
        )
      })
      .join(''),
  )
  .join('')
const code = buildSync({
  entryPoints: ['src/app.js'],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
}).outputFiles[0].text
const page = read('src/page.html')
  .replace('/*STYLE*/', () => fontCss + read('src/style.css'))
  .replace('/*APP*/', () => code.replaceAll('</script', '<\\/script'))
  .replace('NOTICES', () =>
    [
      'vendor/MultiAb-LICENSE',
      'vendor/abdraw/LICENSE',
      'vendor/abdraw/NOTICE.md',
      'node_modules/fflate/LICENSE',
      ...fonts.map((f) => 'node_modules/@fontsource/' + f + '/LICENSE'),
    ]
      .map(read)
      .join('\n\n'),
  )
fs.writeFileSync('index.html', page)
if (process.argv[2]) {
  const payload = {
    zip: fs.readFileSync(process.argv[2]).toString('base64'),
    tiers: process.argv[3] ? JSON.parse(read(process.argv[3])) : {},
  }
  fs.writeFileSync(
    'scene.private.html',
    page.replace(
      'id="bank">null',
      () => 'id="bank">' + JSON.stringify(payload).replaceAll('<', '\\u003c'),
    ),
  )
}
