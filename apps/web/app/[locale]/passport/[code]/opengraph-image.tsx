import {OG_SIZE,passportImage} from '../../../../lib/og-cards';
export const alt='Galaxiora Star Passport';
export const size=OG_SIZE;
export const contentType='image/png';
export default async function Image({params}:{params:Promise<{locale:string;code:string}>}){
 const p=await params;return passportImage(p.locale,p.code,'preview');
}
