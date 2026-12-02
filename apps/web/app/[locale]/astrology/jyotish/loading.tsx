/** Immediate route transition feedback while Jyotish's larger client UI is loading.
 * Next streams the finished page behind this boundary; its inline replacement
 * script cannot execute in a JS-disabled browser. Give that browser a useful,
 * explicit fallback rather than an endless loading indicator. */
export default function LoadingJyotish(){
 return <main className="as-jyotish-loading" aria-live="polite" aria-label="Jyotish loading">
  <div className="as-loading-emblem" aria-hidden="true">✧</div>
  <p>Galaxiora · Jyotish</p>
  <div className="as-jyotish-loading-title">Завантаження натальної карти / Loading birth chart…</div>
  <div className="as-loading-skeleton" aria-hidden="true"><span/><span/><span/></div>
  <noscript>
   <style>{'.as-jyotish-loading .as-loading-emblem,.as-jyotish-loading .as-jyotish-loading-title,.as-jyotish-loading .as-loading-skeleton{display:none!important}'}</style>
   <section data-testid="natal-no-js" style={{maxWidth:520,padding:24,textAlign:'center'}}>
    <h1>Натальна карта / Birth chart</h1>
    <p>Для розрахунку карти потрібен JavaScript. Увімкніть його в налаштуваннях браузера та оновіть сторінку.</p>
    <p lang="en">The birth-chart calculator requires JavaScript. Enable it in your browser and reload the page.</p>
    <p><a href="/uk/methodology">Методологія розрахунків</a>{' · '}<a href="/en/methodology">Calculation methodology</a></p>
   </section>
  </noscript>
 </main>;
}
