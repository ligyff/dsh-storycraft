import { build } from 'esbuild'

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
