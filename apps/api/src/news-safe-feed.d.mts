export function publicV4(ip:string):boolean;
export function pinnedGet(raw:string,options?:{maxBytes?:number;accept?:string;deadlineMs?:number;validators?:{etag?:string;lastModified?:string}}):Promise<{status:number;headers:Record<string,string|string[]|undefined>;body:string}>;
export function robotsPolicy(body:string,path:string):{allowed:boolean;delayMs:number};
export function probeFeed(raw:string,get?:typeof pinnedGet,sleep?:(ms:number)=>Promise<unknown>,format?:'rss'|'news-sitemap'):Promise<{xml:string;finalUrl:string;validators:{etag?:string;lastModified?:string}}>;
export function createConditionalFeedReader(get?:typeof pinnedGet,options?:{maxEntries?:number;maxBytes?:number}):(url:string,format?:'rss'|'news-sitemap')=>Promise<{xml:string;finalUrl:string;unchanged:boolean}>;
