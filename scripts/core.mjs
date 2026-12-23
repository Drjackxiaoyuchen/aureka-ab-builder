import { buildSync } from 'esbuild'
const names = [
  'stock',
  'library',
  'compact',
  'dna',
  'plan',
  'fidelity',
  'entry',
]
const contents = names
  .map((n) => "export * from './src/" + n + ".js'")
  .join('\n')
const code = buildSync({
  stdin: { contents, resolveDir: process.cwd() },
  write: false,
  bundle: true,
  format: 'esm',
}).outputFiles[0].text
export default await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
)
