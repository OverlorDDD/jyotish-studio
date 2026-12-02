/** Native link stays usable with JavaScript disabled. The static root-layout
 * delegate handles activation before or after React hydration, without changing
 * the URL fragment or triggering the natal calculator's history listener. */
export default function SkipToContent({children,className}:{children:React.ReactNode;className:string}){
 return <a href="#main-content" className={className}>{children}</a>;
}
