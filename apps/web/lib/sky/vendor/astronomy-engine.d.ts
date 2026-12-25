/** Only the functions used by ../day-sky.ts. Source: astronomy-engine 2.1.19 (npm), esm/astronomy.js, unmodified, MIT. */
type Time=object;type Vector=object;
export function SunPosition(date:Date):{elon:number};
export function EclipticGeoMoon(date:Date):{lon:number;lat:number;dist:number};
export function GeoVector(body:string,date:Date|Time,aberration:boolean):Vector;
export function Ecliptic(vector:Vector):{elon:number;elat:number};
