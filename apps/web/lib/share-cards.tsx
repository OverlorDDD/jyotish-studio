/** 1200×630 link previews for the site and its stories: the picture carries the subject,
 * the title is set in our own Cyrillic font. JPEG, because messengers skip heavy previews.
 * Everything is read from disk. X covers the bottom left corner with its own label,
 * so nothing important stands in the lowest 60 pixels. */
import {ImageResponse} from 'next/og';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {OG_SIZE,ogFonts} from './og-cards';
import {HORO_YEAR,signBySlug,type HoroPeriod,type HoroSystem} from './horoscope-signs';

type Locale='uk'|'en';
export type ShareCard={title:string;kicker:string;action:string;image:string;cards?:string[];note?:string;shift?:number};
export const SHARE_TYPE='image/jpeg';
const file=(p:string)=>path.join(process.cwd(),'public',p);

export const PAGE_CARDS={
 home:{image:'/news/covers/milky-way.webp',
  uk:{kicker:'Астрологія, Таро, Панчанга',title:'Яким було небо, коли ви народилися?',action:'Дізнатися'},
  en:{kicker:'Astrology, Tarot, Panchanga',title:'What was the sky like when you were born?',action:'Find out'}},
 natal:{image:'/news/covers/saturn.webp',
  uk:{kicker:'Натальна карта Джйотіш',title:'Ваша карта неба за датою народження',action:'Порахувати'},
  en:{kicker:'Vedic birth chart',title:'Your sky map from your birth date',action:'Calculate'}},
 panchanga:{image:'/news/covers/moon-hills.webp',
  uk:{kicker:'Панчанга на сьогодні',title:'Коли сьогодні братися до справ?',action:'Обрати місто'},
  en:{kicker:'Panchanga for today',title:'When is the good hour today?',action:'Choose a city'}},
 news:{image:'/news/covers/meteors.webp',
  uk:{kicker:'GalaxiNews',title:'Що зараз відбувається на небі',action:'Читати'},
  en:{kicker:'GalaxiNews',title:'What is happening in the sky now',action:'Read'}},
 tarot:{image:'/news/covers/candle.webp',cards:['/tarot/galaxiora/major-priestess.webp','/tarot/galaxiora/major-moon.webp'],
  uk:{kicker:'Таро',title:'Яка карта випаде вам сьогодні?',action:'Витягнути карту'},
  en:{kicker:'Tarot',title:'Which card will you draw today?',action:'Draw a card'}},
 horoscope:{image:'/news/covers/dawn-hills.webp',
  uk:{kicker:'Гороскоп на сьогодні',title:'Який сьогодні день для вашого знака?',action:'Обрати знак'},
  en:{kicker:'Horoscope for today',title:'What kind of day is it for your sign?',action:'Choose a sign'}},
 vedic:{image:'/news/covers/moon-hills.webp',
  uk:{kicker:'Ведичний гороскоп на сьогодні',title:'В Індії ваш знак може бути іншим',action:'Дізнатися'},
  en:{kicker:'Vedic horoscope for today',title:'Are you the same sign in India?',action:'Find out'}}
} satisfies Record<string,{image:string;cards?:string[];uk:Omit<ShareCard,'image'>;en:Omit<ShareCard,'image'>}>;
export type SharePage=keyof typeof PAGE_CARDS;
const SECTION:Record<string,SharePage>={tarot:'tarot',news:'news',panchanga:'panchanga',astrology:'natal',horoscope:'horoscope'};
export const sectionPage=(section:string):SharePage=>SECTION[section]||'home';

/** Pictures with the subject in the middle move right, out from under the title. */
const CENTRED=/\/(?:mercury|venus|mars|mars-close|jupiter|saturn|sun|moon-(?:full|first|last|new)|eclipse-(?:solar|lunar)|lotus)\.webp$/;
export const pictureShift=(src:string)=>CENTRED.test(src)?250:0;
/** Large enough to read on a phone, small enough for four lines. */
export function titleSize(title:string,narrow:boolean){
 const n=title.length+(narrow?14:0);
 return n<=12?116:n<=34?78:n<=52?68:n<=72?58:n<=95?50:44;
}
async function picture(src:string,width:number,height:number){
 const {default:sharp}=await import('sharp');
 const bytes=await sharp(await readFile(file(src))).resize(width,height,{fit:'cover'}).jpeg({quality:88}).toBuffer();
 return 'data:image/jpeg;base64,'+bytes.toString('base64');
}
const soft=async(src:string|undefined,w:number,h:number)=>{if(!src)return null;try{return await picture(src,w,h);}catch{return null;}};

export async function shareCard(card:ShareCard):Promise<Response>{
 const faces=(card.cards||[]).slice(0,2),shift=card.shift??pictureShift(card.image);
 const [bg,logo,...cards]=await Promise.all([soft(card.image,1200,675),
  readFile(path.join(process.cwd(),'brand-assets','galaxiora-approved-spiral-6.png')).then(b=>'data:image/png;base64,'+b.toString('base64')).catch(()=>null),
  ...faces.map(src=>soft(src,264,414))]);
 const shown=cards.filter((x):x is string=>!!x),narrow=shown.length>0,wide=narrow?shown.length>1?630:740:shift?690:760;
 const png=new ImageResponse(
  <div style={{display:'flex',width:'100%',height:'100%',position:'relative',fontFamily:'Inter',color:'#FFFFFF',background:'#0B1230'}}>
   {/* A solid strip hides the edge of a shifted picture. */}
   {bg?<img src={bg} width={1200} height={675} style={{position:'absolute',left:shift,top:-22}}/>:null}
   <div style={{position:'absolute',left:0,top:0,width:1200,height:630,background:'linear-gradient(90deg,rgba(7,10,32,.94) 0%,rgba(7,10,32,.88) 30%,rgba(7,10,32,.55) 52%,rgba(7,10,32,.12) 76%,rgba(7,10,32,0) 100%)'}}/>
   {bg&&shift?<div style={{position:'absolute',left:0,top:0,width:520,height:630,background:'linear-gradient(90deg,#070A20 0%,#070A20 48.2%,rgba(7,10,32,0) 100%)'}}/>:null}
   {shown.map((src,i)=><img key={i} src={src} width={264} height={414} style={{position:'absolute',top:shown.length>1?i?128:88:108,right:shown.length>1?i?66:266:110,
    borderRadius:16,border:'3px solid rgba(240,207,150,.85)',transform:'rotate('+(shown.length>1?i?6:-6:4)+'deg)',boxShadow:'0 24px 60px rgba(0,0,0,.6)'}}/>)}
   <div style={{position:'absolute',left:64,top:46,display:'flex',alignItems:'center',gap:16}}>
    {logo?<img src={logo} width={56} height={56}/>:null}
    <div style={{display:'flex',fontSize:32,fontWeight:700}}>Galaxiora</div>
   </div>
   <div style={{position:'absolute',left:64,top:130,width:wide,height:420,display:'flex',flexDirection:'column',justifyContent:'center'}}>
    <div style={{display:'flex',fontSize:28,fontWeight:700,color:'#F2CC86'}}>{card.kicker}</div>
    <div style={{display:'flex',fontSize:titleSize(card.title,narrow),fontWeight:700,letterSpacing:-1.5,lineHeight:1.12,marginTop:14}}>{card.title}</div>
    {card.note?<div style={{display:'flex',fontSize:30,fontWeight:500,color:'#D9DEEF',marginTop:12}}>{card.note}</div>:null}
    <div style={{display:'flex',marginTop:30}}>
     <div style={{display:'flex',alignItems:'center',padding:'13px 30px 14px',borderRadius:999,background:'#F2CC86',color:'#0B1230',fontSize:28,fontWeight:700}}>{card.action+' →'}</div>
    </div>
   </div>
  </div>,{...OG_SIZE,fonts:await ogFonts()});
 const bytes=Buffer.from(await png.arrayBuffer());
 const {default:sharp}=await import('sharp');
 const jpeg=await sharp(bytes).jpeg({quality:86,mozjpeg:true}).toBuffer();
 return new Response(new Uint8Array(jpeg),{headers:{'content-type':SHARE_TYPE,'cache-control':'public, max-age=3600, s-maxage=86400'}});
}
export function pageCard(page:SharePage,locale:string){
 const c=PAGE_CARDS[page],l:Locale=locale==='uk'?'uk':'en';
 return shareCard({...c[l],image:c.image,cards:'cards' in c?c.cards:undefined});
}

/** Sign page: «Гороскоп на сьогодні · Скорпіон» over the sign's own constellation. */
export function signCard(locale:string,system:HoroSystem,slug:string,period:HoroPeriod){
 const s=signBySlug(slug),uk=locale==='uk';
 if(!s)return pageCard(system==='vedic'?'vedic':'horoscope',locale);
 const when:Record<HoroPeriod,string>=uk?{today:'на сьогодні',tomorrow:'на завтра',week:'на тиждень',month:'на місяць',year:'на '+HORO_YEAR+' рік'}:
  {today:'for today',tomorrow:'for tomorrow',week:'for the week',month:'for the month',year:'for '+HORO_YEAR};
 const vedic=system==='vedic',kind=vedic?(uk?'Ведичний гороскоп':'Vedic horoscope'):(uk?'Гороскоп':'Horoscope');
 return shareCard({kicker:kind+' '+when[period],title:uk?s.uk:s.en,image:'/news/covers/sign-'+s.slug+'.webp',shift:250,action:uk?'Читати':'Read',
  // The Vedic pages go by the Moon sign, so birth dates would mislead there.
  note:vedic?(uk?'За знаком Місяця':'By Moon sign'):s.western[uk?'uk':'en']});
}
