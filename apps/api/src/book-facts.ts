/** Birth book, judgement layer. It gathers the evidence of all sixteen charts and weighs it; no sentences live here.
 * Method: a house is judged by itself, its lord and its natural significator (Phaladeepika 15), the main chart gives
 * the promise and the topical chart refines it, and a planet's overall strength is Vimshopaka Bala with the
 * Shodashavarga weights (Brihat Parashara Hora Shastra 7). Thresholds are the editorial choice of Galaxiora: they are set on
 * 400 invented charts so that strong, even and difficult verdicts are about equally frequent, without flattery. */
import type {CalculatedChart} from '../../../packages/jyotish-core/src/index.ts';
import {avSignsFromNatal,calculateAshtakavarga} from './ashtakavarga.ts';
import {BOOK_AREAS,type BookArea,type Join} from './book-texts-areas.ts';
import {sixtieth} from './book-texts-deep.ts';
import {aspectedHouses,buildReader10Facts,dignityOf,PLANETS,signLord,type Dignity,type Planet} from './reader10-facts.ts';
import {sixteenCharts,SHODASHAVARGA,type ChartOf16,type VargaNumber} from './sixteen-charts.ts';
export type Tier='strong'|'mixed'|'hard';
type Seven=Exclude<Planet,'Rahu'|'Ketu'>;
export const SEVEN=PLANETS.filter((p):p is Seven=>p!=='Rahu'&&p!=='Ketu');
/** Shodashavarga weights, twenty in total. */
export const WEIGHT:Record<VargaNumber,number>={1:3.5,2:1,3:1,4:.5,7:.5,9:3,10:.5,12:.5,16:2,20:.5,24:.5,27:.5,30:1,40:.5,45:.5,60:4};
const FRIENDS:Record<Seven,readonly Seven[]>={Sun:['Moon','Mars','Jupiter'],Moon:['Sun','Mercury'],Mars:['Sun','Moon','Jupiter'],Mercury:['Sun','Venus'],Jupiter:['Sun','Moon','Mars'],Venus:['Mercury','Saturn'],Saturn:['Mercury','Venus']};
const ENEMIES:Record<Seven,readonly Seven[]>={Sun:['Venus','Saturn'],Moon:[],Mars:['Mercury'],Mercury:['Moon'],Jupiter:['Mercury','Venus'],Venus:['Sun','Moon'],Saturn:['Sun','Moon','Mars']};
const GOOD=new Set([1,4,5,7,9,10]),HARD=new Set([6,8,12]),GROW=new Set([3,6,10,11]);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export type AreaVerdict={area:BookArea;sign:number;lord:Planet;occupants:Planet[];lookers:Planet[];bindus:number;given:number;unfold:number;
 givenTier:Tier;unfoldTier:Tier;tier:Tier;total:number;join:Join;alsoRules:number|null;leadsTo:number|null};
export type PairFact={a:Planet;b:Planet;together:boolean;from:Planet[]};
export type YogaId='raja'|'yogakaraka'|'gajakesari'|'dhana'|'exchange'|'viparita'|'manglik'|'kemadruma'|'neechabhanga'|'vargottama'|'cluster';
export type YogaFact={id:YogaId;planets:Planet[];houses:number[]};
export function buildBookFacts(chart:CalculatedChart,exactMinutes=true){
 const f=buildReader10Facts(chart),charts=sixteenCharts(chart),d1=charts.get(1)!;
 const av=calculateAshtakavarga(avSignsFromNatal(chart.d1,f.lagna.sign)),used=SHODASHAVARGA.filter(n=>n!==60||exactMinutes);
 const lordOf=(house:number)=>signLord((f.lagna.sign+house-2)%12+1);
 const houseIn=(p:Planet)=>f.planets[p].house;
 /** Natural friendship combined with the temporary one: planets in 2, 3, 4, 10, 11 and 12 from each other are friends. */
 const relation=(p:Seven,other:Seven)=>{
  const natural=FRIENDS[p].includes(other)?1:ENEMIES[p].includes(other)?-1:0,step=(d1.planets[other].sign-d1.planets[p].sign+12)%12+1;
  return natural+([2,3,4,10,11,12].includes(step)?1:-1);
 };
 const points=(p:Seven,sign:number)=>{const d=dignityOf(p,sign);if(d==='exalted'||d==='own')return 20;if(d==='debilitated')return 5;return [5,7,10,15,18][relation(p,signLord(sign) as Seven)+2];};
 const force=Object.fromEntries(PLANETS.map(p=>{
  const dignities=Object.fromEntries(SHODASHAVARGA.map(n=>[n,dignityOf(p,charts.get(n)!.planets[p].sign)])) as Record<VargaNumber,Dignity>,house=houseIn(p);
  if(p==='Rahu'||p==='Ketu'){const strong=p==='Rahu'?[3,6,10,11]:[3,6,9,12],hard=p==='Rahu'?[2,8,12]:[2,7,8];
   return [p,{score:null,byChart:null,dignities,tier:(strong.includes(house)?'strong':hard.includes(house)?'hard':'mixed') as Tier,total:0,best:null,worst:null}];}
  const byChart=Object.fromEntries(SHODASHAVARGA.map(n=>[n,points(p,charts.get(n)!.planets[p].sign)])) as Record<VargaNumber,number>;
  const weight=used.reduce((n,v)=>n+WEIGHT[v],0),score=used.reduce((n,v)=>n+WEIGHT[v]*byChart[v],0)/weight;
  const own=f.planets[p].dignity,total=(score-12.4)/1.6+(own==='exalted'?1.5:own==='own'?1:own==='debilitated'?-1.5:0)+(GOOD.has(house)?.5:HARD.has(house)?-.75:0);
  const topical=used.filter(v=>v!==1&&v!==60).sort((a,b)=>byChart[b]-byChart[a]||WEIGHT[b]-WEIGHT[a]);
  return [p,{score,byChart,dignities,total,tier:(total>=1?'strong':total<=-1?'hard':'mixed') as Tier,best:topical[0],worst:topical.at(-1)!}];
 })) as Record<Planet,{score:number|null;byChart:Record<VargaNumber,number>|null;dignities:Record<VargaNumber,Dignity>;tier:Tier;total:number;best:VargaNumber|null;worst:VargaNumber|null}>;
 /** One planet inside one topical chart. D2 knows only two halves. */
 const inChart=(p:Planet,n:VargaNumber)=>{
  const spot=charts.get(n)!.planets[p];
  if(n===2){const solar=spot.sign===5;return p==='Mercury'?0:['Sun','Mars','Jupiter'].includes(p)===solar?1:-1;}
  const d=dignityOf(p,spot.sign),byFriend=p==='Rahu'||p==='Ketu'?0:force[p].byChart![n]>=15?.5:force[p].byChart![n]<=7?-.5:0;
  return (d==='exalted'?2:d==='own'?1.5:d==='debilitated'?-1.5:byFriend)+(GOOD.has(spot.house)?.75:HARD.has(spot.house)?-1:0);
 };
 const topical=(n:VargaNumber,lord:Planet,karaka:Planet)=>{
  if(n===2)return inChart(lord,2)+(karaka===lord?0:inChart(karaka,2));
  const own=signLord(charts.get(n)!.lagnaSign);
  return inChart(lord,n)+(karaka===lord?0:inChart(karaka,n)*.75)+(own===lord||own===karaka?0:inChart(own,n)*.5);
 };
 const topicTier=(n:VargaNumber,value:number):Tier=>n===2?(value>=1?'strong':value<=-1?'hard':'mixed'):value>=1.5?'strong':value<=-.5?'hard':'mixed';
 const areas:AreaVerdict[]=BOOK_AREAS.map(area=>{
  const H=area.house,sign=(f.lagna.sign+H-2)%12+1,lord=signLord(sign),L=f.planets[lord],n=area.chart as VargaNumber;
  const occupants=PLANETS.filter(p=>houseIn(p)===H),lookers=(['Jupiter','Saturn','Mars'] as const).filter(p=>houseIn(p)!==H&&aspectedHouses(p,houseIn(p)).includes(H));
  const bindus=av.sav[sign-1],k=f.planets[area.karaka];
  const kind=(p:Planet)=>p==='Jupiter'||p==='Venus'?1:p==='Moon'||p==='Mercury'?.5:GROW.has(H)?.4:p==='Sun'||p===lord?0:-.75;
  const given=(L.dignity==='exalted'?2:L.dignity==='own'?1.5:L.dignity==='debilitated'?-1.5:0)+(L.house===H?.5:HARD.has(L.house)&&!HARD.has(H)?-1:GOOD.has(L.house)?.75:0)
   +clamp(occupants.reduce((s,p)=>s+kind(p),0),-1.5,1.5)+(lookers.includes('Jupiter')?.75:0)-(lookers.includes('Saturn')&&lord!=='Saturn'?.5:0)
   +(k.dignity==='exalted'||k.dignity==='own'?.75:k.dignity==='debilitated'?-.75:0)+(bindus>=30?.75:bindus<=25?-.75:0);
  const unfold=topical(n,lord,area.karaka),givenTier:Tier=given>=1.75?'strong':given<=0?'hard':'mixed',unfoldTier=topicTier(n,unfold),total=given*1.2+unfold;
  const join:Join=unfoldTier==='strong'?(givenTier==='strong'?'agree':'grow'):unfoldTier==='hard'?(givenTier==='hard'?'hard':'fade'):givenTier==='hard'?'hard':'even';
  const rules=f.planets[lord].rules.filter(h=>h!==H);
  // The headline never outruns the argument: a promise that fades is not called strong, one that grows is not called weak.
  const tier:Tier=join==='agree'?'strong':join==='hard'?'hard':givenTier==='strong'&&join==='even'?'strong':'mixed';
  return {area,sign,lord,occupants,lookers,bindus,given,unfold,givenTier,unfoldTier,tier,total,join,alsoRules:rules[0]??null,leadsTo:L.house===H?null:L.house};
 });
 const lagnaLord=f.lagnaLord.name;
 const chartTier=(n:VargaNumber):Tier=>{
  if(n===1){const s=SEVEN.reduce((x,p)=>x+force[p].total,0);return s>=2?'strong':s<=-2.5?'hard':'mixed';}
  const area=n===9?undefined:areas.find(a=>a.area.chart===n);if(area)return area.unfoldTier;
  const [lord,karaka]:[Planet,Planet]=n===12?[lordOf(4),'Sun']:n===40?[lordOf(4),'Moon']:n===45?[lordOf(9),'Sun']:[lagnaLord,'Sun'];
  return topicTier(n,topical(n,lord,karaka));
 };
 /** D60, the heaviest chart: the nature of the planet's own sixtieth part and its place inside the chart. */
 const deep=exactMinutes?Object.fromEntries(PLANETS.map(p=>{
  const x=f.planets[p],part=sixtieth(x.sign,x.degrees),value=part.nature+inChart(p,60)*.75;
  return [p,{part,value,tier:(value>=1.25?'strong':value<=-.75?'hard':'mixed') as Tier}];
 })) as Record<Planet,{part:ReturnType<typeof sixtieth>;value:number;tier:Tier}>:null;
 const pairs:PairFact[]=[];
 for(let i=0;i<9;i++)for(let j=i+1;j<9;j++){
  const a=PLANETS[i],b=PLANETS[j];if(a==='Rahu'&&b==='Ketu')continue;
  const together=houseIn(a)===houseIn(b);if(!together&&(b==='Rahu'||b==='Ketu'))continue;
  const from=together?[]:[a,b].filter((p,k)=>aspectedHouses(p,houseIn(p)).includes(houseIn(k?a:b)));
  if(together||from.length)pairs.push({a,b,together,from});
 }
 pairs.sort((x,y)=>Number(y.together)-Number(x.together)||y.from.length-x.from.length);
 const yogas:YogaFact[]=[],add=(id:YogaId,planets:Planet[],houses:number[]=[])=>yogas.push({id,planets,houses}),moon=f.planets.Moon.house;
 const fromMoon=(p:Planet)=>(houseIn(p)-moon+12)%12+1;
 if(f.yogakaraka)add('yogakaraka',[f.yogakaraka.name],[f.yogakaraka.house]);
 raja:for(const k of [1,4,7,10])for(const t of [5,9]){const a=lordOf(k),b=lordOf(t);if(a!==b&&houseIn(a)===houseIn(b)&&!HARD.has(houseIn(a))){add('raja',[a,b],[houseIn(a)]);break raja;}}
 if([1,4,7,10].includes(fromMoon('Jupiter')))add('gajakesari',['Jupiter','Moon'],[houseIn('Jupiter'),moon]);
 {const a=lordOf(2),b=lordOf(11);if(a===b?GOOD.has(houseIn(a))||houseIn(a)===11||houseIn(a)===2:houseIn(a)===houseIn(b)&&!HARD.has(houseIn(a)))add('dhana',a===b?[a]:[a,b],[houseIn(a)]);}
 for(let x=1;x<=12;x++)for(let y=x+1;y<=12;y++)if(lordOf(x)!==lordOf(y)&&houseIn(lordOf(x))===y&&houseIn(lordOf(y))===x)add('exchange',[lordOf(x),lordOf(y)],[x,y]);
 for(const h of [6,8,12])if(HARD.has(houseIn(lordOf(h)))&&houseIn(lordOf(h))!==h){add('viparita',[lordOf(h)],[h,houseIn(lordOf(h))]);break;}
 for(const p of SEVEN)if(f.planets[p].dignity==='debilitated'){const s=houseIn(signLord(f.planets[p].sign));if([1,4,7,10].includes(s)||[1,4,7,10].includes((s-moon+12)%12+1))add('neechabhanga',[p,signLord(f.planets[p].sign)],[houseIn(p)]);}
 const stable=SEVEN.filter(p=>d1.planets[p].sign===charts.get(9)!.planets[p].sign);if(stable.length)add('vargottama',stable);
 for(let h=1;h<=12;h++){const here=PLANETS.filter(p=>houseIn(p)===h);if(here.length>=4)add('cluster',here,[h]);}
 if([1,2,4,7,8,12].includes(houseIn('Mars')))add('manglik',['Mars'],[houseIn('Mars')]);
 // Cancelled when a planet stands in an angle from the lagna or the Moon, so only the full form is reported.
 if(!SEVEN.some(p=>p!=='Moon'&&p!=='Sun'&&([1,2,4,7,10,12].includes(fromMoon(p))||[1,4,7,10].includes(houseIn(p)))))add('kemadruma',['Moon'],[moon]);
 return {f,charts,force,areas,deep,pairs,yogas,used,chartTier,exactMinutes,houseIn,lordOf};
}
export type BookFacts=ReturnType<typeof buildBookFacts>;
export type {ChartOf16};
