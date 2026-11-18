const {test}=require('node:test');
const assert=require('node:assert/strict');
const MarkdownIt=require('markdown-it');
const {adaptiveSvg,isolateAdaptiveSvg}=require('../lib/adaptive-svg.cjs');
test('isolates adaptive SVG styles without altering artwork',()=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="200pt"><style>@media (prefers-color-scheme:dark){:root{--ink:white}}</style><path fill="var(--ink)"/></svg>';
 const result=isolateAdaptiveSvg(svg);
 assert.match(result,/dg-adaptive-svg/);
 assert.equal(Buffer.from(result.match(/base64,([^"]+)/)[1],'base64').toString(),svg);
 assert.equal(isolateAdaptiveSvg(result),result);
 assert.match(new MarkdownIt({html:true}).use(adaptiveSvg).render(svg),/dg-adaptive-svg/);
});
test('leaves ordinary SVG and code samples unchanged',()=>{
 const svg='<svg><path/></svg>';assert.equal(isolateAdaptiveSvg(svg),svg);
 assert.match(new MarkdownIt({html:true}).use(adaptiveSvg).render('```svg\n<svg>prefers-color-scheme:dark</svg>\n```'),/&lt;svg&gt;/);
});
