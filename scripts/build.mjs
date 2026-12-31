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

for (const file of ['.codebuddy-plugin/plugin.json', '.codebuddy-plugin/marketplace.json']) {
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  let changed = false
  if (manifest.version !== pkg.version) { manifest.version = pkg.version; changed = true }
  for (const p of manifest.plugins ?? []) {
    if (p.version !== pkg.version) { p.version = pkg.version; changed = true }
  }
  if (changed) writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
}

await import('./build-dumate.mjs')
