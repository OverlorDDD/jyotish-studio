import {isPortalLocale} from '../../../../../lib/brand';
import {parsePassportCode} from '../../../../../lib/passport-code';
import {passportImage} from '../../../../../lib/og-cards';
/** 1080×1920 picture for stories. The address holds three signs, so nothing personal is requested. */
export async function GET(_:Request,{params}:{params:Promise<{locale:string;code:string}>}){
 const {locale,code}=await params;
 if(!isPortalLocale(locale)||!parsePassportCode(code))return new Response('Not found',{status:404});
 const image=await passportImage(locale,code,'story');
 return new Response(await image.arrayBuffer(),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=86400','X-Robots-Tag':'noindex'}});
}
