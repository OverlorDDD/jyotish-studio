import type {SemanticInput} from './semantic-taxonomy.mjs';
import type {pinnedGet,robotsPolicy} from '../news-safe-feed.mjs';
export type ArticleEvidence={paragraph:string;publishedAt:string|null;modifiedAt:string|null;publicationConflict:boolean;labels:string[]};
export function parseArticleEvidence(html:string,url:string):ArticleEvidence|null;
export function readArticleEvidence(row:SemanticInput,options:{allowedKeys:ReadonlySet<string>;get:typeof pinnedGet;robots:typeof robotsPolicy;sleep?:(ms:number)=>Promise<unknown>}):Promise<ArticleEvidence|null>;
