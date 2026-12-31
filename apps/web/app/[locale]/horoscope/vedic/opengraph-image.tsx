import {OG_SIZE} from '../../../../lib/og-cards';
import {SHARE_TYPE,pageCard} from '../../../../lib/share-cards';
export const alt='Galaxiora horoscope';
export const size=OG_SIZE;
export const contentType=SHARE_TYPE;
export const dynamic='force-dynamic';
export default async function Image({params}:{params:Promise<{locale:string}>}){
 return pageCard('vedic',(await params).locale);
}
