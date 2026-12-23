const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
// The same bundled Lucide icons as the rest of the UI, with individually addressable strokes.
const railArt = Object.fromEntries(
  [
    'house',
    'compass',
    'users',
    'music',
    'trophy',
    'list-ordered',
    'chart-no-axes-column',
    'shuffle',
  ].map((name) => {
    const svg = fs.readFileSync(
      path.join(root, 'assets', 'icons', name + '.svg'),
      'utf8',
    )
    return [
      name,
      svg
        .slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.indexOf('</svg>'))
        .trim(),
    ]
  }),
)
require('esbuild').buildSync({
  absWorkingDir: root,
  entryPoints: ['motion-ui/index.jsx'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: 'SavepointMotion',
  jsx: 'automatic',
  target: 'chrome140',
  define: {
    'process.env.NODE_ENV': '"production"',
    SAVEPOINT_RAIL_ART: JSON.stringify(railArt),
  },
  minify: true,
  outfile: 'generated/movement.js',
  legalComments: 'inline',
})
const notices = [
  'motion-ui/react-bits/LICENSE.md',
  ...[
    'react',
    'react-dom',
    'scheduler',
    'motion',
    'motion-dom',
    'motion-utils',
    'framer-motion',
  ].map(
    (name) =>
      'node_modules/' +
      name +
      '/' +
      (name.includes('motion') ? 'LICENSE.md' : 'LICENSE'),
  ),
]
fs.writeFileSync(
  path.join(root, 'generated/movement-licenses.txt'),
  notices
    .map(
      (file) => file + '\n\n' + fs.readFileSync(path.join(root, file), 'utf8'),
    )
    .join('\n\n'),
)
