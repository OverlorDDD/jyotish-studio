export function publicV4(ip:string):boolean;
export function pinnedGet(raw:string,options?:{maxBytes?:number;accept?:string;deadlineMs?:number}):Promise<{status:number;headers:Record<string,string|string[]|undefined>;body:string}>;
export function robotsPolicy(body:string,path:string):{allowed:boolean;delayMs:number};
export function probeFeed(raw:string,get?:typeof pinnedGet,sleep?:(ms:number)=>Promise<unknown>):Promise<{xml:string;finalUrl:string}>;
