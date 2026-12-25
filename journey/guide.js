/* The local matching model supplies every result, score and vector. No prompt leaves the tab. */
const Guide=(()=>{
 const id=x=>document.getElementById(x);
 const sky=id('atlas'),box=id('question'),answer=id('response'),chips=id('prompts'),facts=id('insights'),fresh=id('fresh');
 const preset=[...chips.children].map(b=>b.textContent),base=facts.cloneNode(true);
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 let af,show=false,reduced=false,last=-500,engine,chat,modelPromise,current=null,started=0,selected=-1,revision=0;
 const markers=Array.from({length:67},(_,i)=>({a:i*2.39996323,z:(i+.5)/33.5-1,x:0,y:0,size:0,t:0,score:0,rank:100,tx:0,ty:0}));
 function load(){
    if(!modelPromise)modelPromise=new Promise((resolve,reject)=>{
      const js=el('script');js.src='answers.js';
      js.onload=()=>{try{engine=window.beginAnswers();chat=engine.chat();resolve()}catch(e){reject(e)}};
      js.onerror=()=>reject(Error("Model unavailable"));document.head.appendChild(js);
    });return modelPromise;
 }
 function addQuestions(list){
    chips.replaceChildren();
    for(const item of list)chips.append(el('button',item));
 }
 const hrefFor={
   'api-migration':'#cs-migration','mapping-engine':'#cs-mapping','workforce-platform':'#cs-workforce','chatbot':'#cs-chatbot','cost-model':'#cs-cost','starship':'#ship','arcade':'#arcade','start-here':'#work','this-site':'#painted-skyline','career-path':'#story','emt':'#story','contact':'#contact','power-user':'#about','hill-money-watch':'https://desertcache.github.io/portfolio/blog/index.html'
 };
 const slugs={'#featured':'#copilot','#stack':'#about','#build':'#about','#top':'#home','starship.html':'#ship','arcade.html':'#arcade'};
 function part(p){
    const e=p.entry;
    if(p.aside)answer.append(el('p',p.aside,'aside'));
    const content=el('div',null,'reply');
    if(['orb','this-site','start-here','arcade'].includes(e.id))content.append(el('small','From the original portfolio'));
    const lines=p.lines||[e.answer,...(e.points||[]),...(e.detail||[])];
    for(const line of lines)content.append(el('p',line));
    const target=hrefFor[e.id]||slugs[e.link]||(e.link?.startsWith('work/')?'#'+e.link.slice(5,-5):e.link);
    if(target&&/^(#[-a-z]+|https:\/\/(github.com|desertcache.github.io)\/|Samuel_Bates_CV\.pdf)/.test(target)){
      const a=el('a',target.includes('.pdf')?'Open résumé ↗':target.startsWith('https')?'View source ↗':'Explore this topic →','why');
      a.href=target;
      if(!target.startsWith('#')){a.target='_blank';a.rel='noopener noreferrer'}
      content.append(a);
    }
    answer.append(content)
 }
 function rankBlock(turn){
    const details=el('details'),summary=el('summary','Inspect the match');
    details.append(summary);
    const time=el('p','Local search · '+turn.ms.toFixed(2)+' ms · '+engine.matcher.size+' phrasings','aside');details.append(time);
    for(const s of turn.steps){
      const row=el('div',null,'reason');row.append(el('strong',s.title));
      if(s.detail)row.append(el('span',s.detail));
      const v=s.view;
      if(v?.type==='pieces')row.append(el('span',engine.embedder.pieces(v.text).map(i=>i.text).join('  ·  ')));
      if(v?.type==='vector'){
        const strip=el('div',null,'vector');strip.setAttribute('aria-label','The signed components of this question’s vector');
        for(const n of v.vector){const x=el('i');x.style.height=Math.max(1,Math.min(22,Math.abs(n)*95))+'px';x.style.transform='translateY('+(n<0?50:-50)+'%)';strip.append(x)}
        row.append(strip);
      }
      if(v?.type==='ranked')for(const a of v.rows)row.append(el('span',a.score.toFixed(3)+'  ·  '+a.text));
      details.append(row);
    }
    details.append(el('p','Scores are cosine similarities, not probabilities. Conversation context can affect which answer appears.','aside'));
    answer.append(details)
 }
 function showRank(turn){
    const list=turn.ranked||[];
    markers.forEach((m,i)=>{
      const at=list.findIndex(r=>r.entry===engine.entries[i]);
      m.rank=at<0?100:at;m.score=list[at]?.score??0;
      m.best=turn.parts.some(p=>p.entry===engine.entries[i]);
    });
    facts.replaceChildren();
    if(list.length){
      facts.append(el('small','Closest phrasings · cosine similarity'));
      for(const item of list.slice(0,3)){
        const b=el('button');b.append(el('span',item.matched),el('b',item.score.toFixed(3)));
        b.onclick=()=>ask(item.matched);facts.append(b)
      }
    }
    started=performance.now();current=turn;selected=-1;draw(started,true);
 }
 async function ask(q){
    q=q.trim().slice(0,400);if(!q)return;
    const n=++revision;box.value=q;
    answer.replaceChildren(el('p','Searching on this device…','aside'));fresh.hidden=false;
    try{
      await load();if(n!==revision)return;
      const turn=chat.turn(q);
      showRank(turn);answer.replaceChildren();
      for(const p of turn.parts)part(p);
      if(!turn.parts.length)answer.append(el('p',turn.message||'I couldn’t match that. Try another question.'));
      rankBlock(turn);
      const list=turn.suggest.map(v=>v.asks[0]).filter(t=>t!==q).slice(0,2);
      addQuestions(list.length?list:preset);
      if(show){Score.chime(turn.parts.length?5:2);id('ask').scrollTop=0;window.scrollTo(0,0)}
    }catch(e){
      answer.replaceChildren(el('p','The local answer model could not open. You can still browse the work or email Sam.'));
      modelPromise=null;console.warn(e);
    }
 }
 function reset(){
   revision++;if(engine)chat=engine.chat();box.value='';answer.replaceChildren();addQuestions(preset);fresh.hidden=true;current=null;selected=-1;
   facts.replaceChildren(...Array.from(base.cloneNode(true).children));
   markers.forEach(m=>{m.score=0;m.rank=100;m.best=false});draw(performance.now(),true)
 }
 function draw(now,force=false){
    if(!show||(!force&&now-last<30))return;last=now;
    const w=sky.clientWidth,h=sky.clientHeight;if(!w||!h)return;
    const g=Lights.layer(sky,w,h,1.65),t=reduced?1:now/1000,progress=reduced?1:Math.max(0,Math.min(1,(now-started)/960)),blend=progress*progress*(3-2*progress);
    const R=Math.min(w,h)*.413,cx=w*.5,cy=h*.5;
    g.clearRect(0,0,w,h);g.save();g.globalCompositeOperation='lighter';
    const turn=t*.092;
    for(const [i,m] of markers.entries()){
      const L=Math.sqrt(1-m.z**2),u=turn+m.a,q=R*L,depth=Math.sin(u)*L;
      let x=cx+Math.cos(u)*q,y=cy+R*(m.z*.936+depth*.314);
      const z=.5+depth*.5;
      if(current){
        const a=m.a+turn*.6,b=R*(m.rank<3?.14+m.rank*.165:.99-.49*Math.max(0,m.score));
        x+=(cx+b*Math.cos(a)-x)*blend;y+=(cy+b*Math.sin(a)-y)*blend
      }
      m.x=x;m.y=y;m.size=(current?m.rank<3?3.7:1+Math.max(0,m.score)*3:1.1+1.45*z)*(i===selected?1.6:1);
      m.alpha=current?m.rank<3?1:.24+.67*Math.max(0,m.score):.46+z*.54;
    }
    g.lineWidth=.75;
    for(let i=0;i<62;i++){
      const m=markers[i];
      for(let k=i+1;k<62;k++){
        const v=markers[k],dist=Math.hypot(v.x-m.x,v.y-m.y);
        if(dist>R*.37)continue;
        g.beginPath();g.moveTo(m.x,m.y);g.lineTo(v.x,v.y);
        g.strokeStyle='rgba(236,188,146,'+(.39*(1-dist/(R*.37)))+')';g.stroke()
      }
    }
    if(current){
      for(const m of markers.filter(k=>k.rank<3)){
        const c=m.best?'#ffbe71':'#d6beff';
        g.beginPath();g.moveTo(cx,cy);g.lineTo(m.x,m.y);g.strokeStyle=c;g.globalAlpha=m.best?.82:.42;g.stroke();g.globalAlpha=1;
      }
    }
    for(const m of markers){
      const color=m.best?'#ffab58':m.rank<3?'#cbbeff':'#fac295';
      Lights.colorDot(g,m.x,m.y,m.size*6,color,m.alpha);
      g.fillStyle=m.best?'#ffecbd':'#fff3de';g.globalAlpha=m.alpha;g.beginPath();g.arc(m.x,m.y,m.size,0,6.29);g.fill();g.globalAlpha=1;
    }
    Lights.colorDot(g,cx,cy,R*.32,'#fa825a',current?.73:.32);
    if(current&&progress<1){g.beginPath();g.strokeStyle='rgba(255,191,126,'+(1-progress)+')';g.arc(cx,cy,R*progress*1.25,0,6.29);g.stroke()}
    g.restore()
 }
 function frame(t){draw(t);if(show&&!reduced&&!document.hidden)af=requestAnimationFrame(frame)}
 sky.addEventListener('pointermove',e=>{
    if(!engine)return;
    let m=-1,near=20;
    markers.forEach((p,i)=>{let d=Math.hypot(e.offsetX-p.x,e.offsetY-p.y);if(d<near){m=i;near=d}});
    selected=m;sky.style.cursor=m>=0?'pointer':'';sky.title=m>=0?engine.entries[m].asks[0]:'';
    if(reduced)draw(performance.now(),true)
 });
 sky.addEventListener('pointerleave',()=>{selected=-1});
 sky.addEventListener('click',()=>{if(selected>=0&&engine)ask(engine.entries[selected].asks[0])});
 id('askform').onsubmit=e=>{e.preventDefault();ask(box.value)};
 chips.onclick=e=>{if(e.target.tagName==='BUTTON')ask(e.target.textContent)};
 fresh.onclick=()=>{reset();box.focus({preventScroll:true})};
 function view(active,reduce){
    show=active;reduced=reduce;cancelAnimationFrame(af);
    if(show){load().catch(()=>{});draw(performance.now(),true);if(!reduced)af=requestAnimationFrame(frame)}
 }
 document.addEventListener('visibilitychange',()=>{if(show)view(true,reduced)});
 return {view};
})();
