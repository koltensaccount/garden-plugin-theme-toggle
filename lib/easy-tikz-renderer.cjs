const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const Module = require('node:module');
const getResvgWasm = require('./resvg-wasm.cjs');
const payload = require('./easy-tikz-renderer.data.cjs');

const code = zlib.gunzipSync(Buffer.from(payload, 'base64')).toString('utf8');
const wrappedFs = Object.create(fs);
wrappedFs.readFileSync = function readFileSync(filePath, options) {
  if (typeof filePath === 'string' && path.basename(filePath) === 'resvg.wasm' && !fs.existsSync(filePath)) {
    return getResvgWasm();
  }
  return fs.readFileSync(filePath, options);
};

const inner = new Module(__filename, module);
inner.filename = __filename;
inner.paths = Module._nodeModulePaths(__dirname);
const origRequire = inner.require.bind(inner);
inner.require = function customRequire(id) {
  if (id === 'node:fs' || id === 'fs') return wrappedFs;
  return origRequire(id);
};
inner._compile(code, __filename);
module.exports = inner.exports;
