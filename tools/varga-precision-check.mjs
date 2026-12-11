import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {divisionalLongitude, graha, nakshatraOf, signIndex} from '../packages/jyotish-core/src/index.ts';
import {calculateVargaFromLongitudes, vargaBoundaryDistanceArcseconds, vargaPart, vargaSign} from '../packages/jyotish-core/src/vargas.ts';

const division = Number(process.argv[2]);
const rows = JSON.parse(readFileSync(0, 'utf8'));
const names = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
const circle = Array.from({length:12}, (_, i) => i);
const close = (a,b) => Math.abs(a-b) <= 2 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b));
for (let i = 0; i < rows.length; i += 9) {
  const group = names.map((_,j) => rows[(i+j) % rows.length]);
  const asc = rows[(i + 17) % rows.length];
  const points = group.map(([longitude],j) => ({name:names[j],longitude,speed:j%2 ? -1 : 1}));
  const chart = calculateVargaFromLongitudes(division,asc[0],points);
  assert.deepEqual(chart, calculateVargaFromLongitudes(division,asc[0],points));
  const houses = circle.slice(asc[3]).concat(circle.slice(0,asc[3]));
  assert.equal(chart.lagna.house,1);
  for (const [j, row] of [asc, ...group].entries()) {
    const [x,s,p,sign,distance,pada,projected,fraction] = row, where = 'D'+division+' @ '+x;
    const body = j === 0 ? chart.lagna : chart.planets[j-1];
    assert.equal(body.birthSign,s+1,where);
    assert.equal(body.part,p+1,where);
    assert.equal(body.vargaSign,sign+1,where);
    assert.equal(body.house,houses.indexOf(sign)+1,where);
    assert.equal(body.retrograde,j>0 && (j-1)%2===1,where);
    assert.equal(vargaSign(x,division),sign,where);
    assert.equal(vargaPart(x,division),p,where);
    assert.equal(body.boundaryDistanceArcseconds,vargaBoundaryDistanceArcseconds(x,division),where);
    assert.ok(close(body.boundaryDistanceArcseconds,distance),where+' distance '+body.boundaryDistanceArcseconds+' vs '+distance);
    assert.equal(signIndex(x),s,where);
    const nak = nakshatraOf(x);
    assert.equal(nak.index,Math.floor(pada/4),where+' nakshatra');
    assert.equal(nak.pada,pada%4+1,where+' pada');
    assert.ok(nak.fraction >= 0 && nak.fraction < 1,where+' fraction');
    assert.ok(Math.abs(nak.fraction-fraction) <= 2*Number.EPSILON,where+' independent fraction');
    if (projected !== null) {
      const lon = divisionalLongitude(x,division);
      assert.equal(signIndex(lon),sign,where+' projected sign');
      assert.ok(close(lon,projected),where+' projected degree '+lon+' vs '+projected);
      assert.equal(graha('Moon',lon,divisionalLongitude(asc[0],division)).house,body.house,where);
    }
  }
}
for (const invalid of [NaN,Infinity,-Infinity]) {
  for (const f of [vargaSign,vargaPart,vargaBoundaryDistanceArcseconds]) assert.throws(()=>f(invalid,division),RangeError);
  assert.throws(()=>signIndex(invalid),RangeError);
  assert.throws(()=>nakshatraOf(invalid),RangeError);
  if (division===9||division===10) assert.throws(()=>divisionalLongitude(invalid,division),RangeError);
}
