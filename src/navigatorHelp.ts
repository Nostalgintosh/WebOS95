import {el} from "./dom";

const preference="minios.navigator.hideClip";
const tips={
  home:"Hello, time traveler! Pick a date in UTC and choose Find capture. Wayback may find a page from a different day.",
  archive:"Check both clocks! Requested is the time you picked. Actual is the capture Wayback found. If the preview is blank, try Open in Brave."
};

function voiceRank(voice:SpeechSynthesisVoice){
  const order=[/truvoice.*(?:adult\s*)?male\s*#?\s*3\b/i,/\bFred\b/i,/\bRalph\b/i,/\bAlbert\b/i];
  const n=order.findIndex(pattern=>pattern.test(voice.name));
  return n<0?order.length:n;
}

export function navigatorHelp(status:HTMLElement,archived:()=>boolean){
  let hidden=false;
  try{hidden=localStorage.getItem(preference)==="1";}catch{}
  const trigger=el("button","mn-clip"),tip=el("aside","mn-tip");
  trigger.type="button";tip.hidden=true;
  const title=el("b"),copy=el("p"),sprite=el("div","mn-wave");
  sprite.setAttribute("aria-hidden","true");
  const controls=el("div","mn-voice");
  const choices=el("select");choices.setAttribute("aria-label","Local voice");
  const play=el("button",null,"Play voice"),stop=el("button",null,"Stop");
  const info=el("small"); info.setAttribute("role","status");
  const hide=el("button"),done=el("button",null,"Got it");
  for(const button of [play,stop,hide,done]) button.type="button";
  function slider(label:string){
    const field=el("label",null,label);
    const input=el("input");input.type="range";input.min="0.6";input.max="1.4";input.step="0.1";input.value="1";
    field.append(input);controls.append(field);return input;
  }
  controls.append(choices,play,stop);
  const pitch=slider("Pitch"),rate=slider("Rate");
  controls.append(info);
  tip.append(sprite,title,copy,controls,hide,done);
  status.append(trigger,tip);

  const engine=window.speechSynthesis;
  let voices:SpeechSynthesisVoice[]=[],speech:SpeechSynthesisUtterance|null=null;
  function updateControls(){
    play.disabled=!voices.length || !!speech;
    stop.disabled=!speech;
    choices.disabled=!voices.length || !!speech;
    pitch.disabled=rate.disabled=!voices.length || !!speech;
  }
  function refreshVoices(){
    if(tip.hidden||speech)return;
    const previous=choices.value;
    voices=(typeof SpeechSynthesisUtterance==="undefined"?[]:engine?.getVoices()||[]).filter(v=>v.localService && /^en\b/i.test(v.lang))
      .sort((a,b)=>voiceRank(a)-voiceRank(b));
    choices.replaceChildren(...voices.map(v=>new Option(v.name,v.voiceURI)));
    if(voices.some(v=>v.voiceURI===previous))choices.value=previous;
    if(!voices.length)choices.append(new Option("No local English voice",""));
    choices.onchange=()=>{
      const voice=voices[choices.selectedIndex];
      info.textContent=!voice?"Voice unavailable. Text tips still work.":
        voiceRank(voice)===0?"Local TruVoice":"Local fallback · "+voice.name;
    };
    choices.dispatchEvent(new Event("change"));
    updateControls();
  }
  function silence(){
    if(speech){
      speech=null;engine.cancel();info.textContent="Stopped";
    }
    updateControls();
  }
  play.onclick=()=>{
    const voice=voices[choices.selectedIndex];
    if(tip.hidden || !voice?.localService || speech)return;
    // Only fixed, original lines are ever spoken. No page text or addresses.
    const line=new SpeechSynthesisUtterance(archived()?tips.archive:tips.home);
    line.voice=voice;line.lang=voice.lang;line.pitch=+pitch.value;line.rate=+rate.value;
    speech=line;updateControls();
    info.textContent="Playing locally · "+voice.name;
    function finish(message:string){
      if(speech!==line)return;
      speech=null;info.textContent=message;updateControls();
    }
    line.onend=()=>finish("Finished");
    line.onerror=()=>finish("Voice unavailable. Choose another local voice.");
    try{engine.speak(line);}catch{finish("Could not play this voice.");}
  };
  stop.onclick=silence;
  function appearance(){
    trigger.classList.toggle("plain",hidden);
    trigger.textContent=hidden?"Tips":"";
    trigger.title=hidden?"Browsing tips":"Ask Clippy for a browsing tip";
    trigger.setAttribute("aria-label",trigger.title);
    trigger.setAttribute("aria-expanded",String(!tip.hidden));
    hide.textContent=hidden?"Show Clippy":"Hide Clippy";
    sprite.hidden=hidden;
    title.textContent=hidden?"Browsing tip":"A tip from Clippy";
  }
  function dismiss(){
    silence();tip.hidden=true;sprite.classList.remove("wave");
    trigger.setAttribute("aria-expanded","false");
    engine?.removeEventListener("voiceschanged",refreshVoices);
  }
  trigger.onclick=()=>{
    if(!tip.hidden){dismiss();return;}
    tip.hidden=false;appearance();copy.textContent=archived()?tips.archive:tips.home;
    if(!hidden)sprite.classList.add("wave");
    engine?.addEventListener("voiceschanged",refreshVoices);refreshVoices();
  };
  hide.onclick=()=>{
    hidden=!hidden;
    try{localStorage.setItem(preference,hidden?"1":"0");}catch{}
    dismiss();appearance();
  };
  done.onclick=dismiss;
  appearance();
  function visibility(){if(document.hidden)dismiss();}
  function change(event:StorageEvent){
    if(event.key!==preference)return;
    hidden=event.newValue==="1";dismiss();appearance();
  }
  window.addEventListener("storage",change);
  document.addEventListener("visibilitychange",visibility);
  return {dismiss,close(){dismiss();window.removeEventListener("storage",change);document.removeEventListener("visibilitychange",visibility);}};
}
