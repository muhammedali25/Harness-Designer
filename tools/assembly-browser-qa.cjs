/* Generate an offline, dependency-free real-browser QA page. */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const renderer = path.join(root, 'app/src/renderer');
const dest = path.join(root, 'tests/.assembly-qa');
fs.mkdirSync(dest, { recursive: true });
const sources = ['core/version.js', 'data/colors.js', 'data/contacts.js', 'core/schema.js',
  'core/numbering.js', 'render/symbols.js', 'render/face.js', 'data/library.js', 'core/migrate.js',
  'core/derive.js', 'core/demo.js', 'render/assembly.js', 'ui/assembly-view.js'];
const sandbox = { console, localStorage: { getItem: () => null, setItem() {} } };
sandbox.window = sandbox;
vm.createContext(sandbox);
const code = sources.map((name) => fs.readFileSync(path.join(renderer, name), 'utf8'));
code.forEach((source) => vm.runInContext(source, sandbox));
let html = '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Assembly browser QA</title><style>' +
  fs.readFileSync(path.join(renderer, 'styles/theme.css'), 'utf8') +
  fs.readFileSync(path.join(renderer, 'styles/app.css'), 'utf8') +
  'body{display:block;overflow:auto;margin:0;background:#edf0f4}main{padding:24px;max-width:1600px;margin:auto}' +
  'h1{font-size:18px;margin:0 0 8px}.assembly-viewport{height:700px}</style>' +
  '<main><h1>WIREx · Montaj Çizimi</h1><div id="assemblyPanel"></div><pre id="qa"></pre></main>';
code.forEach((source) => { html += '<script>' + source.replace(/<\/script/gi, '<\\/script') + '</script>'; });
html += '<script>const qaState=' + JSON.stringify(sandbox.HDemo.build()).replace(/</g, '\\u003c') + ';' +
  fs.readFileSync(path.join(root, 'tests/assembly-browser-check.js'), 'utf8') + '</script></html>';
const file = path.join(dest, 'check.html');
fs.writeFileSync(file, html);
console.log(file);
