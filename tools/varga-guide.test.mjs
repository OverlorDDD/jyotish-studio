import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateAllVargas} from '../packages/jyotish-core/src/vargas.ts';
import {SHODASHAVARGA,EXAMPLE_MINUTES,exampleLine} from '../apps/web/lib/shodashavarga-content.ts';
const NAMES=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
test('every example in the guide is what the calculator really gives',()=>{
 for(const v of SHODASHAVARGA){if(v.division===1){assert.equal(v.example,null);continue;}
  const e=v.example,longitude=(e.sign-1)*30+e.degree+EXAMPLE_MINUTES/60;
  const chart=calculateAllVargas(0,NAMES.map(name=>({name,longitude,speed:1}))).find(x=>x.division===v.division);
  assert.equal(chart.planets.find(p=>p.name===e.planet).vargaSign,e.to,'D'+v.division);
  assert.match(exampleLine(v,'uk'),new RegExp('у D'+v.division+' потрапляє до '));}
});
test('the guide speaks to a reader: «ви», Ukrainian names, no internal labels',()=>{
 const page=readFileSync(new URL('../apps/web/app/[locale]/astrology/divisional-charts/page.tsx',import.meta.url),'utf8');
 const uk=SHODASHAVARGA.flatMap(v=>[v.name.uk,v.theme.uk,v.what.uk,v.how.uk,v.exampleText.uk]).join(' ')+page.slice(page.indexOf(' uk:{'),page.indexOf('} as const'));
 assert.doesNotMatch(uk,/N4|JQA|серверн|внутрішн[а-яіїє]+ перевірк|(^|[^а-яіїєґ])(почни|порівняй|досліди|введи|обери|перевір)([^а-яіїєґ]|$)/i);
 for(const v of SHODASHAVARGA)assert.match(v.name.uk,/^[А-ЯІЇЄҐ]/);
 assert.doesNotMatch(SHODASHAVARGA.map(v=>v.what.en+v.how.en+v.exampleText.en).join(' '),/[а-яіїєґ]/i);
});
