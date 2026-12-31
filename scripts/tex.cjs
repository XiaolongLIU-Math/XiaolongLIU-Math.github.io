// Server-side typesetting. GitHub Actions has Node. No NPM install or CDN.
const fs = require('node:fs');
const katex = require('./vendor/katex.min.js');

const formulas = JSON.parse(fs.readFileSync(0, 'utf8'));
const result = formulas.map(({code, display, source}) => {
  try {
    return katex.renderToString(code, {
      displayMode: display,
      output: 'htmlAndMathml',
      throwOnError: true,
      trust: false,
      macros: { '\\CC': '\\mathbb{C}', '\\RR': '\\mathbb{R}', '\\ZZ': '\\mathbb{Z}' },
    });
  } catch (error) {
    console.error(source + ' — ' + code + '\n' + error.message);
    process.exit(1);
  }
});
process.stdout.write(JSON.stringify(result));
