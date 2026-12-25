/* Facts (package P4a): the answer bar's texts are Sam's approved answers (answers.js, 5 MB with its model). Since 2026-12-23 that file is the answer
   box's own bank as it stands, so nothing is corrected here any more; the bar only keeps one word on one line and draws its arrows. */
(()=>{
  const mend=t=>t.replace(/pre-pilot/g,'pre-\u2060pilot');      // (kept on one line)
  let real;
  Object.defineProperty(window,'beginAnswers',{configurable:true,get:()=>real,set:f=>{real=(...a)=>{
    const r=f(...a);
    for(const e of r.entries){e.answer=mend(e.answer);for(const k of ['points','detail'])if(e[k])e[k]=e[k].map(mend)}
    return r;
  }}});
  // The answers' links wear the page's drawn arrow, not a typed one.
  const box=document.getElementById('response'),DRAWN={'\u2192':['arr','M3.5 12h16m-6.5-6.5L19.5 12 13 18.5'],'\u2197':['up','M5 19 19 5M6 5h13v13']};
  if(box)new MutationObserver(()=>{
    for(const a of box.querySelectorAll('a.why')){
      const words=a.textContent.trim(),way=DRAWN[words.slice(-1)];if(!way||a.firstElementChild)continue;
      a.textContent=words.slice(0,-1).trim()+' ';
      a.insertAdjacentHTML('beforeend','<svg aria-hidden="true" class="icon '+way[0]+'" viewBox="0 0 24 24"><path d="'+way[1]+'"/></svg>');
    }
  }).observe(box,{childList:true,subtree:true});
})();
