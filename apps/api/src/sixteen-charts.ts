/** The one list of charts for reports: all sixteen, in one shape. CalculatedChart keeps D1, D9 and D10 in separate
 * fields for historical reasons; new features must read charts from here, so that none is forgotten. */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import {calculateAllVargas,SHODASHAVARGA,type VargaNumber} from '../../../packages/jyotish-core/src/vargas.ts';
import {PLANETS,type Planet} from './reader10-facts.ts';
export {SHODASHAVARGA,type VargaNumber};
export type Spot={sign:number;house:number};
export type ChartOf16={division:VargaNumber;lagnaSign:number;planets:Record<Planet,Spot>};
export function sixteenCharts(chart:CalculatedChart):ReadonlyMap<VargaNumber,ChartOf16>{
 const rows=calculateAllVargas(chart.ascendant.longitude,chart.d1.map(p=>({name:p.name,longitude:p.longitude,speed:p.retrograde?-1:1})));
 const map=new Map(rows.map(v=>[v.division,{division:v.division,lagnaSign:v.lagna.vargaSign,
  planets:Object.fromEntries(PLANETS.map(n=>{const p=v.planets.find(x=>x.name===n)!;return [n,{sign:p.vargaSign,house:p.house}];})) as Record<Planet,Spot>}] as const));
 // The stored charts were verified on calculation; a different sign here means the rules moved apart.
 for(const [n,list,lagna] of [[1,chart.d1,chart.ascendant],[9,chart.d9,chart.lagnaD9],[10,chart.d10,chart.lagnaD10]] as const){
  const own=map.get(n)!;if(own.lagnaSign!==lagna.sign||PLANETS.some(p=>list.find(x=>x.name===p)?.sign!==own.planets[p].sign))throw Error('Sixteen charts disagree with the verified D'+n);
 }
 if(map.size!==SHODASHAVARGA.length)throw Error('Sixteen charts incomplete');
 return map;
}
