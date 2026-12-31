import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'

const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: false,
  logLevel: 'info',
}

await build({
  ...common,
  entryPoints: ['src/server.ts'],
  outfile: 'lib/server.js',
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
})

await build({
  ...common,
  entryPoints: ['src/plugin.ts'],
  outfile: 'lib/index.js',
  external: [],
})

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const codexManifestPath = '.codex-plugin/plugin.json'
const codexManifest = JSON.parse(readFileSync(codexManifestPath, 'utf8'))
if (codexManifest.version !== pkg.version) {
  codexManifest.version = pkg.version
  writeFileSync(codexManifestPath, JSON.stringify(codexManifest, null, 2) + '\n')
}
