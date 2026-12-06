const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {execFileSync} = require('node:child_process');
const esbuild = require('esbuild');
const root = path.resolve(__dirname,'..');
const source = process.env.EASY_TIKZ_SOURCE;
const pinned = '51c6a7c2b86d0a5b439191e0511518ea22b203bc';
if (!source || execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim() !== pinned) throw new Error('Set EASY_TIKZ_SOURCE to the pinned Easy TikZ checkout: '+pinned);
fs.mkdirSync(path.join(root,'lib'),{recursive:true});
const rawOut = path.join(root,'lib/easy-tikz-renderer.raw.cjs');
esbuild.build({
  absWorkingDir:root,entryPoints:['build/tikz-entry.js'],outfile:rawOut,bundle:true,platform:'node',target:'node18',minify:true,legalComments:'external',metafile:true,
  define:{'process.env.EASY_TIKZ_SOURCE':JSON.stringify(source)},inject:[path.join(root,'build/tikz-dom.js')],
  plugins:[{
    name:'garden-math-labels',setup(build){
      build.onLoad({filter:/[/\\]src[/\\]mathlabel\.ts$/},()=>({contents:fs.readFileSync(path.join(root,'build/tikz-math.js'),'utf8'),loader:'js',resolveDir:path.join(root,'build')}));
    },
  }],
}).then(result=>{
  const rawBundle = fs.readFileSync(rawOut);
  const gzBundleB64 = zlib.gzipSync(rawBundle, { level: 9 }).toString('base64');
  fs.writeFileSync(path.join(root,'lib/easy-tikz-renderer.data.cjs'), `module.exports = "${gzBundleB64}";\n`);
  fs.rmSync(rawOut, { force: true });
  if (fs.existsSync(rawOut + '.LEGAL.txt')) {
    fs.renameSync(rawOut + '.LEGAL.txt', path.join(root,'lib/easy-tikz-renderer.cjs.LEGAL.txt'));
  }
  const rawWasm = fs.readFileSync(path.join(root,'node_modules/@resvg/resvg-wasm/index_bg.wasm'));
  const gzWasmB64 = zlib.gzipSync(rawWasm, { level: 9 }).toString('base64');
  fs.writeFileSync(
    path.join(root,'lib/resvg-wasm.cjs'),
    `const zlib = require('node:zlib');\nlet cached;\nmodule.exports = function getResvgWasm() {\n  if (!cached) cached = zlib.gunzipSync(Buffer.from("${gzWasmB64}", "base64"));\n  return cached;\n};\n`
  );
  fs.rmSync(path.join(root,'lib/resvg.wasm'), { force: true });
  fs.writeFileSync(path.join(root,'lib/easy-tikz-renderer.cjs'), `const fs = require('node:fs');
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
`);
  fs.copyFileSync(path.join(source,'LICENSE.md'),path.join(root,'lib/EASY-TIKZ-LICENSE.txt'));
  const packages=new Set();
  for(const file of Object.keys(result.metafile.inputs)){
    const match=file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/);
    if(match)packages.add(path.resolve(root,match[1]));
  }
  const notices=[];
  for(const dir of [...packages].sort()){
    for(const file of fs.readdirSync(dir).filter(n=>/^(license|licence|copying)(\.|$)/i.test(n))){
      if(fs.statSync(path.join(dir,file)).isFile())notices.push(path.basename(dir)+' / '+file+'\n'+fs.readFileSync(path.join(dir,file),'utf8'));
    }
  }
  fs.writeFileSync(path.join(root,'lib/THIRD-PARTY-LICENSES.txt'),notices.join('\n\n'));
}).catch(e=>{console.error(e);process.exitCode=1;});
