'use client';

import {useEffect, useRef, useState} from 'react';
import {Code2} from 'lucide-react';
import type {PortalLocale} from '../../lib/brand';
import {publicSiteOrigin} from '../../lib/site-indexing';
import styles from './BreathingEmbedCopy.module.css';

export default function BreathingEmbedCopy({locale}: {locale: PortalLocale}) {
  const uk = locale === 'uk';
  const label = uk ? 'Скопіювати код віджета' : 'Copy widget embed code';
  const title = uk ? 'Дихальний таймер Galaxiora' : 'Galaxiora breathing timer';
  const src = (publicSiteOrigin() ?? 'https://galaxiora.com') + '/' + locale + '/embed/breathing';
  const code = `<iframe src="${src}" title="${title}" loading="lazy" referrerpolicy="no-referrer" width="100%" height="850" style="display:block;width:100%;border:0"></iframe>`;
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<'idle' | 'copied' | 'manual'>('idle');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setReady(true); }, []);
  useEffect(() => {
    if (result === 'manual') selectCode();
  }, [result]);

  function selectCode() {
    field.current?.focus();
    field.current?.select();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setResult('copied');
    } catch {
      setResult('manual');
      selectCode();
    }
  }

  const codeLabel = uk ? 'HTML-код таймера' : 'Timer embed HTML';
  return <div id="breathing-widget" className={styles.footer}>
    <button type="button" className={styles.copy} disabled={!ready} onClick={copy}>
      <Code2 size={16} aria-hidden="true"/>{label}
    </button>
    <span role="status" className={styles.status}>
      {result === 'copied' && (uk ? 'Код скопійовано' : 'Code copied')}
      {result === 'manual' && (uk ? 'Скопіюйте виділений код через меню браузера.' : 'Use your browser’s Copy command on the selected code.')}
    </span>
    {result === 'manual' && <textarea ref={field} aria-label={codeLabel} rows={3} readOnly spellCheck={false} value={code}/>}
    <noscript><details><summary>{codeLabel}</summary>
      <textarea aria-label={codeLabel} rows={3} readOnly spellCheck={false} value={code}/>
    </details></noscript>
  </div>;
}
