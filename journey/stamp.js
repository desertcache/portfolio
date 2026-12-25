/* Stamp: the film-style location line at the bottom left (package P4a).

   One fixed line, like a location super in a film: where the picture is, how high, and when. It never moves;
   only the words change, so the climbing number and the running clock are what the eye follows. The words
   and the facts behind them are in work/pigment/research/story/copy.md (section 2).

   The contract:
     #stamp                     <div id="stamp" class="stamp" aria-hidden="true"> just before #passages
     Stamp.live                 true once it draws
     .firststamp                the same first stamp again, under the opening's buttons, for phones in portrait
                                (pigment-story.css shows it there only)
     Stamp.frame(p,n)           called by pigment-thread.js once per painted frame, with the story position
                                as shown (p) and the chapter in place (n). It follows p, not n: n changes with
                                the words, half way between chapters, and the stamp changes with the picture

   Each stamp is fields split by " · ". The height sits in [brackets]: it is set in full ink so it reads first.
   On a change, a field that stays the same does not move. A field of the same length rolls only the
   characters that differ ("1,100" to "1,150" moves one digit). Any other field rolls whole: the old one fades
   and drifts up 6 px over 240 ms, and the new one rises 6 px over 420 ms, starting 120 ms before the old has
   gone (critique, fix 6). Reduced motion swaps without moving. */
(()=>{
  const el=document.getElementById('stamp');
  if(!el){window.Stamp={live:false,frame:()=>{}};return}
  const dawn=document.documentElement.dataset.dawn==='fixed';
  const STAMPS=[
    'Camelback · [2,704 ft]',   // and its hour, when the sky is first light (words)
    'Phoenix to Snowbowl · [10,400 ft] of climb',
    'Phoenix · [1,100 ft] · 8:40 AM',
    'Glendale · [1,150 ft] · 12:24 PM',
    'Glendale · [1,150 ft] · 1:55 PM',
    'North of Phoenix · [3,000 ft] · 2:50 PM',
    'Into the pines · [6,500 ft] · 4:20 PM',
    'Flagstaff · [7,000 ft] · 1:45 AM',
    'Another desert · [two moons] · morning',
    'Snowbowl, Flagstaff · [11,500 ft] · 7:50 AM'
  ];
  // The journey is one day exactly: 7:50 on a clear December morning (the sun rose at 7:26, so it stands just over the
  // saddle), and 7:50 the next one at Snowbowl. The hour shows only under that sky: a visitor who picks another from the
  // painting page (data-picked) gets the place and the height.
  // Round 6: the sun is a button. Each light over the painted opening has its hour (palette.js, relight).
  const HOURS={golden:'4:52 PM',dusk:'5:38 PM',night:'8:15 PM',monsoon:'July'};
  const words=n=>STAMPS[n]+(!n&&dawn&&!document.documentElement.dataset.picked?' · '+(document.documentElement.dataset.clock||HOURS[document.documentElement.dataset.light]||'7:50 AM'):'');
  // Where each picture has taken over from the last: the map, the portrait, the desk (its iris half open), the
  // tablet, the storm (the eclipse half shut), the pines, the night, the corridor, and Snowbowl in the door.
  const CUTS=[.68,1.35,2.42,3.3,4.42,5.72,6.6,7.84,8.52];
  const DIVE=[7.25,7.84];   // the planet fills the frame, so the line steps aside until the corridor opens
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const OUT={duration:240,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'};
  const IN={duration:420,delay:120,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'};
  // "Phoenix to Snowbowl · [10,400 ft] of climb" -> [{kind:'place',text},{kind:'alt',text},{kind:'note',text}]
  function parse(s){
    const out=[];
    s.split(' · ').forEach((f,i)=>{
      if(i)out.push({kind:'sep',text:' · '});
      const m=f.match(/^(.*?)\[(.+)\](.*)$/);
      if(!m){out.push({kind:i?'hour':'place',text:f});return}
      if(m[1])out.push({kind:'place',text:m[1]});
      out.push({kind:'alt',text:m[2]});
      if(m[3])out.push({kind:'note',text:m[3]});
    });
    return out;
  }
  // Each field is a span of characters; a character that changes holds both values while it rolls.
  function chars(span,text){span.textContent='';for(const c of text){const i=document.createElement('i');i.textContent=c;span.append(i)}}
  function field(f){const s=document.createElement('span');s.className='f '+f.kind;chars(s,f.text);s.dataset.text=f.text;return s}
  function roll(node,old,moving){
    // node holds the new value in flow; old is laid over it and leaves.
    if(!moving||still.matches)return;
    const ghost=document.createElement('b');ghost.className='out';ghost.textContent=old;ghost.setAttribute('aria-hidden','true');
    node.append(ghost);
    ghost.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-6px)'}],OUT).finished.then(()=>ghost.remove(),()=>ghost.remove());
    node.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],IN);
  }
  let shown='',fields=[];
  const first=document.querySelector('.firststamp');let firstShown='';
  function opening(){if(!first||firstShown===words(0))return;firstShown=words(0);first.textContent='';parse(firstShown).forEach(f=>first.append(field(f)))}
  opening();   // at once: the valley's lights are laid out around it (motifs.js)
  function write(n,moving){
    el.querySelectorAll('.out').forEach(g=>g.remove());
    const next=parse(words(n));
    const same=next.length===fields.length&&next.every((f,i)=>f.kind===fields[i].kind);
    if(!same){
      // A different shape: build it fresh and roll each field in whole.
      const old=el.querySelector('.line');
      const line=document.createElement('span');line.className='line';
      next.forEach(f=>line.append(field(f)));
      if(old&&moving&&!still.matches){
        old.classList.add('out');old.setAttribute('aria-hidden','true');
        old.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-6px)'}],OUT).finished.then(()=>old.remove(),()=>old.remove());
        line.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],IN);
        el.prepend(line);
      }else{el.textContent='';el.append(line)}
      fields=next;return;
    }
    const line=el.querySelector('.line');
    next.forEach((f,i)=>{
      const span=line.children[i],before=span.dataset.text;
      if(before===f.text)return;
      span.dataset.text=f.text;
      if([...before].length===[...f.text].length){
        const a=[...before],b=[...f.text];
        b.forEach((c,j)=>{if(c!==a[j]){const ch=span.children[j];ch.textContent=c;roll(ch,a[j],moving)}});
      }else{
        chars(span,f.text);roll(span,before,moving);
      }
    });
    fields=next;
  }
  let last=0;
  function frame(p){
    last=p;let n=0;while(n<CUTS.length&&p>=CUTS[n])n++;
    const away=p>=DIVE[0]&&p<DIVE[1],was='away' in el.dataset;
    if(away!==was){if(away)el.dataset.away='';else delete el.dataset.away}
    if(p<1)opening();
    if(words(n)===shown)return;
    write(n,!!shown&&!was);   // out of sight, it changes without a roll
    el.dataset.n=n;shown=words(n);
  }
  window.Stamp={live:true,frame,light:()=>frame(last),cuts:CUTS,text:n=>words(n).replace(/[\[\]]/g,'')};
})();
