const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const MarkdownIt=require('markdown-it');
const hooks=require('../index');
const renderer=require('../lib/easy-tikz-renderer.cjs');
const chart='show x from -5 to 5 and y from -2 to 2\naxes in the middle\nxlabel $t$\nylabel $x(t)$\nplot f(x) = cos(x)';

test('build-side graphs are static cached PNGs; callouts, math, unrelated fences and edits survive',async()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dg-tikz-test-'));
  const cwd=process.cwd();process.chdir(tmp);
  try{
    const events={};const context={settings:{}};
    hooks.setupEleventy({on(name,fn){events[name]=fn;}},context);
    await events['eleventy.before']();
    const md=new MarkdownIt();
    require('markdown-it-mathjax3')(md);
    hooks.setupMarkdown(md,context);
    const note='> [!note] Callout stays\n> ```easy-tikz\n'+chart.split('\n').map(l=>'> '+l).join('\n')+'\n> ```\n> After graph\n\n$\\mathbb{Z}$\n\n```js\nconst untouched=true;\n```';
    const before=note;
    const html=md.render(note);
    assert.equal(note,before,'Never writes the source note');
    assert(html.includes('<blockquote>')&&html.includes('Callout stays')&&html.includes('After graph'));
    assert(html.includes('data-c="2124"'),'Regular MathJax is unchanged');
    assert(html.includes('language-js')&&html.includes('const untouched'));
    assert(!html.includes('language-easy-tikz')&&!html.includes('<script'));
    const names=[...html.matchAll(/\/img\/appearance-tikz\/([a-f0-9]+-(?:light|dark)\.png)/g)].map(m=>m[1]);
    assert.equal(names.length,2);
    await events['eleventy.after']({dir:{output:'dist'}});
    for(const name of names){
      const buffer=fs.readFileSync(path.join(tmp,'dist/img/appearance-tikz',name));
      assert.equal(buffer.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.equal(buffer.readUInt32BE(16),3040);
      assert(buffer.readUInt32BE(20)>1000);
      assert(buffer.length>20000,'Chart is not an empty image');
    }
    assert(!fs.readFileSync(path.join(tmp,'dist/img/appearance-tikz',names[0])).equals(fs.readFileSync(path.join(tmp,'dist/img/appearance-tikz',names[1]))),'Light/dark contrast variants differ');
    const cached=path.join(tmp,'.cache/dg-appearance-tikz',names[0]);
    const stamp=fs.statSync(cached).mtimeMs;
    assert.equal(md.render(note),html);
    assert.equal(fs.statSync(cached).mtimeMs,stamp,'Unchanged graph reuses its PNG');
    fs.writeFileSync(cached,'broken image');
    assert.equal(md.render(note),html,'A corrupt cache is regenerated');
    assert.equal(fs.readFileSync(cached).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const changed=md.render(note.replace('cos(x)','sin(x)'));
    assert.notEqual(changed,html,'A graph edit gets a new content-addressed URL');
    const raw='```tikz\n\\draw (0,0) -- (1,1);\n```';
    assert(md.render(raw).includes('language-tikz'),'Do not reinterpret raw LaTeX TikZ');
    assert.throws(()=>md.render('```easy-tikz\nthis is not a chart\n```'),/Easy TikZ export failed/);
    assert.throws(()=>renderer.render('x'.repeat(128001)),/128 KB/);
    const disabled=new MarkdownIt();hooks.setupMarkdown(disabled,{settings:{renderEasyTikz:false}});
    assert(disabled.render('```easy-tikz\n'+chart+'\n```').includes('language-easy-tikz'));
  }finally{process.chdir(cwd);fs.rmSync(tmp,{recursive:true,force:true});}
});

test('3D charts and Easy TikZ JSON export without an Obsidian or browser runtime',async()=>{
  await renderer.prepare();
  const three=renderer.render('3d\nshow x from -2 to 2, y from -2 to 2 and z from 0 to 8\nplot z = x^2 + y^2 for x from -2 to 2 and y from -2 to 2 in blue, opacity 0.7');
  assert(three.png.length>100000);
  const json=renderer.render(JSON.stringify({v:4,functions:[{expression:'sin(x)'}]}));
  assert(json.png.length>20000);
});

test('hollow points and independent path ends survive published PNG rendering',async()=>{
  await renderer.prepare();
  const base={v:4,tools:[{type:'points',name:'P1',points:'(1,1)'},{type:'segment',name:'S1',path:'(0,0); (3,2)'}]};
  const styled=structuredClone(base);
  styled.tools[0].hollow=true;
  styled.tools[1].start='hollow';styled.tools[1].end='arrow';
  for(const dark of [false,true]){
    const plain=renderer.render(JSON.stringify(base),dark);
    const ends=renderer.render(JSON.stringify(styled),dark);
    assert(!plain.png.equals(ends.png),'Endpoint styling changes actual rendered pixels');
    assert.equal(ends.png.readUInt32BE(16),3040);
  }
  const source='point (1, 1) | hollow\nline from (0, 0) to (3, 2) | start hollow, end arrow';
  assert(renderer.render(source).png.length>20000);
});

test('editor-generated redundant show before explicit bounds exports without changing the note', async()=>{
  await renderer.prepare();
  const source='show\n'+chart;
  const note='```easy-tikz\n'+source+'\n```';
  const before=note;
  const md=new MarkdownIt();hooks.setupMarkdown(md,{settings:{}});
  assert.match(md.render(note),/dg-tikz-graph/);
  assert.equal(note,before);
  assert.equal(md.render('```easy-tikz\nshow\n```'),'','An editor-left bare show chart renders empty without failing builds');
  assert.equal(md.render('```easy-tikz\n   \n```'),'','An empty easy-tikz block renders empty without failing builds');
  assert.throws(()=>md.render('```easy-tikz\n'+chart+'\nshow\n```'),/show takes ranges/,'Only the redundant directive preceding explicit bounds is ignored');
});

test('inline adaptive SVGs with prefers-color-scheme are isolated into img data URIs', ()=>{
  const md=new MarkdownIt({html:true});hooks.setupMarkdown(md,{settings:{renderEasyTikz:false}});
  const adaptive='<svg width="320" viewBox="0 0 10 10"><style>@media (prefers-color-scheme: dark){:root{color:#fff}}</style><circle cx="5" cy="5" r="4"/></svg>';
  const plain='<svg width="20" height="20"><circle cx="10" cy="10" r="8"/></svg>';
  const out=md.render(adaptive+'\n\n'+plain);
  assert.match(out,/<img class="dg-adaptive-svg" src="data:image\/svg\+xml;base64,[^"]+" alt="" style="width:320px;max-width:100%;height:auto">/);
  assert.match(out,/<svg width="20" height="20"><circle cx="10" cy="10" r="8"\/><\/svg>/);
});
