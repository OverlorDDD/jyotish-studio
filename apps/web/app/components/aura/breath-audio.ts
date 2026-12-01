// Optional local tone cues. No microphone, network, third-party audio or change to scan timing.
export function createBreathAudio(){
 if(typeof window.AudioContext!=='function')return null;
 try{
  const audio=new AudioContext();const tones:OscillatorNode[]=[];let closed=false;
  void audio.resume().catch(()=>{});
  return {
   start(){
    if(closed)return;
    // Resume on the user's click above, schedule on the same 2 + 4 × 2.5 s scan clock.
    for(const [offset,hz] of [[0,330],[2,440],[4.5,330],[7,440],[9.5,330],[12,523]]){
     const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+offset;
     osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.045,at+.035);gain.gain.exponentialRampToValueAtTime(.001,at+.23);
     osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.25);tones.push(osc);
     osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
   },
   close(){if(closed)return;closed=true;for(const osc of tones){try{osc.stop();}catch{}}void audio.close().catch(()=>{});}
  };
 }catch{return null;}
}
