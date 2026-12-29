/** Who reads the whole birth book, and what everyone gets on the website for free.
 * Paid parts are cut here, on the server: the browser of a guest never receives them. */
import {REPORT_ENTITLEMENT,type NatalReport} from './natal-report-domain.ts';
export const BOOK_VERSION='book-1';
type Access={user:{findUnique(a:object):Promise<{role:string}|null>};billingEntitlement:{findFirst(a:object):Promise<{id:string}|null>}};
/** The administrator, or an account with a paid or gifted entitlement. */
export async function hasFullBook(prisma:unknown,userId:string|null|undefined){
 if(!userId)return false;
 const db=prisma as Access,user=await db.user.findUnique({where:{id:userId},select:{role:true}});if(!user)return false;
 return user.role==='ADMIN'||!!await db.billingEntitlement.findFirst({where:{userId,key:REPORT_ENTITLEMENT,revokedAt:null},select:{id:true}});
}
const D1_ROWS=3;
export type SiteBook=ReturnType<typeof siteBook>;
/** Free: the main thing in a minute, all twelve areas from the main chart, the current period and one area in full as a sample.
 * Paid: how the charts agree and argue, advice and timing, the D60 chapter, inner forces and their pairs, links between areas, sixteen charts,
 * special combinations, the whole map of periods, the full balance and the PDF. */
export function siteBook(b:NatalReport,access:'free'|'full',offer:boolean){
 const now=b.periods.find(p=>p.current)??null,uk=b.language==='uk';
 const common={version:BOOK_VERSION,language:b.language,words:b.words,now,labels:{areas:b.areasTitle,now:uk?'Ваш період зараз':'Your period now',until:uk?'до ':'until '}};
 if(access==='full')return {...common,access,offer:false,brief:b.brief,areas:b.areas.map(a=>({...a,open:true as const})),locked:[] as string[],rest:{deep:b.deep,
  forcesTitle:b.forcesTitle,forcesLead:b.forcesLead,columns:b.columns,forces:b.forces,pairsTitle:b.pairsTitle,pairsLead:b.pairsLead,pairs:b.pairs,linksTitle:b.linksTitle,linksLead:b.linksLead,twins:b.twins,hub:b.hub,hubLabel:b.hubLabel,hubFrom:b.hubFrom,
  chartsTitle:b.chartsTitle,chartsLead:b.chartsLead,charts:b.charts,legend:b.legend,yogasTitle:b.yogasTitle,yogasLead:b.yogasLead,yogas:b.yogas,periodsTitle:b.periodsTitle,periodsLead:b.periodsLead,periods:b.periods,minorTitle:b.minorTitle,minor:b.minor,
  balanceTitle:b.balanceTitle,balanceLead:b.balanceLead,plusTitle:b.plusTitle,minusTitle:b.minusTitle,clashesTitle:b.clashesTitle,pluses:b.pluses,minuses:b.minuses,contradictions:b.contradictions}};
 return {...common,access,offer,rest:null,
  brief:{...b.brief,plus:b.brief.plus.slice(0,3),minus:b.brief.minus.slice(0,2),clash:null},
  areas:b.areas.map((a,i)=>i===0?{...a,open:true as const}:{open:false as const,house:a.house,title:a.title,about:a.about,tier:a.tier,lead:a.lead,given:a.given,paragraphs:a.paragraphs,evidence:a.evidence.slice(0,D1_ROWS)}),
  // Only the numbers are named, so a reader knows what is inside without seeing it.
  locked:uk?['Де ваші карти згодні, а де сперечаються: в усіх 12 сферах','Порада до кожної сфери і коли вона оживає',...(b.deep?['Ваше коріння: окремий розділ за D60, найглибшою картою']:[]),'9 внутрішніх сил і як вони впливають одна на одну','Усі 16 карт із поясненням','Усі періоди життя й докладно найближчі 5 років',
    'Чесний підсумок: плюсів '+b.pluses.length+', мінусів '+b.minuses.length,'PDF, який можна зберегти й роздрукувати']
   :['Where your charts agree and argue, in all 12 areas','Advice for every area and when it wakes up',...(b.deep?['Your roots: a separate chapter on D60, the deepest chart']:[]),'9 inner forces and how they affect each other','All 16 charts explained','Every period of life and the next 5 years in detail',
    'An honest balance: '+b.pluses.length+' pluses, '+b.minuses.length+' minuses','A PDF to keep and print']};
}
