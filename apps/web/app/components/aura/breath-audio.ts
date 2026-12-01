// Language-specific system speech. Only voices matching the selected locale are used.
export function hasBreathVoice(locale:'uk'|'en'){return typeof window!=='undefined'&&'speechSynthesis' in window&&window.speechSynthesis.getVoices().some(v=>v.localService&&v.lang.toLowerCase().startsWith(locale));}
export function createBreathAudio(locale:'uk'|'en'){
 if(!hasBreathVoice(locale))return null;
 const speech=window.speechSynthesis,voice=speech.getVoices().find(v=>v.lang.toLowerCase().startsWith(locale)&&v.localService)||speech.getVoices().find(v=>v.lang.toLowerCase().startsWith(locale));
 // Keep session processing local: decline network voices.
 if(!voice?.localService)return null;
 const timers:ReturnType<typeof setTimeout>[]=[];let closed=false;
 const say=(value:string)=>{if(closed)return;const u=new SpeechSynthesisUtterance(value);u.voice=voice;u.lang=voice.lang;u.rate=.9;speech.speak(u);};
 const uk=locale==='uk';
 return {start(){say(uk?'Підготуйтесь':'Get ready');for(const [ms,words] of [[2000,uk?'Вдих':'Inhale'],[4500,uk?'Видих':'Exhale'],[7000,uk?'Вдих':'Inhale'],[9500,uk?'Видих':'Exhale']] as const)timers.push(setTimeout(()=>say(words),ms));},close(){if(closed)return;closed=true;timers.forEach(clearTimeout);speech.cancel();}};
}
