/** Fixed script, no interpolation of request or visitor data. Install at parser
 * time rather than in a React effect, so a keyboard user can skip during hydration.
 * Capture activation once; do not change history or schedule delayed focus steals. */
export const SKIP_TO_CONTENT_SCRIPT=String.raw`(()=>{
 if(window.__gxSkipReady)return;
 window.__gxSkipReady=true;
 function activate(e){
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  if(e.type==='keydown'&&(e.key!=='Enter'||e.repeat))return;
  if(e.type==='click'&&e.button!==0)return;
  const link=e.target instanceof Element?e.target.closest('a.as-skip-link[href="#main-content"]'):null;
  if(!link)return;
  const main=document.getElementById('main-content');
  if(!(main instanceof HTMLElement))return;
  e.preventDefault();
  e.stopImmediatePropagation();
  main.focus({preventScroll:true});
  main.scrollIntoView({block:'start',behavior:'instant'});
 }
 document.addEventListener('keydown',activate,true);
 document.addEventListener('click',activate,true);
})();`;
