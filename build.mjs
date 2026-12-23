import { buildSync } from 'esbuild'
import fs from 'node:fs'
const read = (f) => fs.readFileSync(f, 'utf8')
const code = buildSync({
  entryPoints: ['src/app.js'],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
}).outputFiles[0].text
const page = read('src/page.html')
  .replace(
    '/*STYLE*/',
    () => read('src/style.css') + '\n' + read('src/map.css'),
  )
  .replace('/*APP*/', () => code.replaceAll('</script', '<\\/script'))
  .replace('NOTICES', () =>
    ['vendor/MultiAb-LICENSE', 'node_modules/fflate/LICENSE']
      .map(read)
      .join('\n\n'),
  )
fs.writeFileSync('index.html', page)
fs.writeFileSync(
  'stock-map.html',
  page.replace('<body>', '<body data-start-map>'),
)
if (process.argv[2]) {
  const payload = {
    zip: fs.readFileSync(process.argv[2]).toString('base64'),
    tiers: process.argv[3] ? JSON.parse(read(process.argv[3])) : {},
  }
  fs.writeFileSync(
    'builder.private.html',
    page.replace(
      'id="bank">null',
      () => 'id="bank">' + JSON.stringify(payload).replaceAll('<', '\\u003c'),
    ),
  )
}
