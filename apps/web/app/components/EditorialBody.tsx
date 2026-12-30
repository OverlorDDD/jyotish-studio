import GlossaryText from './GlossaryText';
import {editorialBlocks,editorialInline} from '../../lib/editorial-format';
import type {Locale} from '../../lib/editorial-public';
function Inline({text,locale,outside}:{text:string;locale:Locale;outside:boolean}){
 return <>{editorialInline(text).map((part,i)=>{
  if(part.kind==='link')return <a key={i} href={part.href} {...(/^https?:/.test(part.href)?{rel:outside?'noopener noreferrer nofollow ugc':'noopener noreferrer'}:{})}>{part.text}</a>;
  const child=<GlossaryText text={part.text} locale={locale}/>;
  return part.kind==='bold'?<strong key={i}>{child}</strong>:part.kind==='italic'?<em key={i}>{child}</em>:<span key={i}>{child}</span>;
 })}</>;
}
/** `outside`: the text is written by a blog author, so search engines must not count its links as ours. */
export default function EditorialBody({body,locale,steps=false,outside=false}:{body:string;locale:Locale;steps?:boolean;outside?:boolean}){
 return <div className={'as-editorial-body '+(steps?'as-cms-steps':'as-lesson-sections')}>{editorialBlocks(body).map((block,i)=>{
  if(block.kind==='ul'||block.kind==='ol'){
   const Tag=block.kind;
   return <Tag key={i}>{block.items.map((item,j)=><li key={j}><Inline text={item} locale={locale} outside={outside}/></li>)}</Tag>;
  }
  if(!('text' in block))return null;
  const child=<Inline text={block.text} locale={locale} outside={outside}/>;
  if(block.kind==='h2')return <h2 key={i}>{child}</h2>;
  if(block.kind==='h3')return <h3 key={i}>{child}</h3>;
  if(block.kind==='quote')return <blockquote key={i}>{child}</blockquote>;
  return steps?<section key={i} className="as-cms-step"><p>{child}</p></section>:<p key={i}>{child}</p>;
 })}</div>;
}
