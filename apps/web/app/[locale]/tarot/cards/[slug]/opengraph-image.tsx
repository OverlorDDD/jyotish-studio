import {OG_SIZE} from '../../../../../lib/og-cards';
import {SHARE_TYPE,pageCard,shareCard} from '../../../../../lib/share-cards';
import {tarotCardBySlug} from '../../../../../lib/tarot-meanings';
import {tarotDeckArt} from '../../../../../lib/tarot-art';
export const alt='Galaxiora Tarot';
export const size=OG_SIZE;
export const contentType=SHARE_TYPE;
export const dynamic='force-dynamic';
export default async function Image({params}:{params:Promise<{locale:string;slug:string}>}){
 const {locale,slug}=await params,card=tarotCardBySlug(slug),uk=locale==='uk';
 if(!card)return pageCard('tarot',locale);
 const art=tarotDeckArt(card.id);
 return shareCard({kicker:uk?'Значення карти Таро':'Tarot card meaning',title:uk?card.name.uk:card.name.en,action:uk?'Читати':'Read',image:'/news/covers/candle.webp',cards:art?[art.src]:[]});
}
