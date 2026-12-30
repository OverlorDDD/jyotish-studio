/** A Latin address from a Ukrainian or English title. Ukrainian letters follow the official romanisation. */
const LETTERS:Record<string,string>={а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ю:'iu',я:'ia',ь:'',ъ:'',ы:'y',э:'e',ё:'io'};
export function slugFromTitle(title:string):string{
 const latin=title.toLowerCase().replace(/['’ʼ`]/g,'').replace(/зг/g,'zgh').split('').map(c=>LETTERS[c]??c).join('').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
 const words=latin.replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean);
 let slug='';
 for(const word of words){const next=slug?slug+'-'+word:word;if(next.length>70)break;slug=next;}
 return slug||words[0]?.slice(0,70)||'';
}
