/* Cue. Trigger points: the way Apple's and Anthropic's pages play an animation once a scroll reaches it.

   The journey rests on its ten chapters (p = 0 to 9), where each chapter's words are in place.
   While a visitor scrolls, the scroll drives the journey through the glide (glide.js), so they are
   always in control. When the scroll stops between two chapters, that was the trigger: the journey
   plays on to the next chapter in the direction the visitor was going, along the film's own curve
   and at the film's own pace, and the scroll bar travels with it. It starts at the speed the picture
   already has, so there is no seam. A nudge too small to mean anything settles back, and a scroll
   that ran a little past a chapter, while that chapter's words are still in place, settles on it.

   However fast the hand, the story keeps near the pace of these transitions (`most`, below).

   Any wheel, touch or scroll key takes over at once; scrolling the other way plays back. The film,
   reduced motion, the chapter menu and arrows (they already land on a chapter) and a scroll bar
   dragged by hand are left alone.

   work/lumen/build.py copies the film's shots from playback.js and the words zones from pacing.json. */
window.Cue=(()=>{
  const SHOTS=[[0,0],[1.9,0],[5.2,0.25],[7.7,0.43],[9.1,0.55],[12.7,0.9],[13.7,1],[16.2,1],[22.8,2],[26.9,2],[27.75,2.17],[28.4,2.3],[29.2,2.42],[32,2.66],[33.7,3],[38.7,3],[39.5,3.15],[40.1,3.26],[43.6,3.66],[45.6,4],[49.4,4],[50.321,4.15],[51.818,4.36],[55.848,4.86],[57,5],[62.5,5],[63.25,5.16],[64.1,5.36],[67.8,5.8],[69.1,6],[73.4,6],[74.547,6.18],[78.878,6.55],[82.7,7],[86.9,7],[89.38,7.33],[91.18,7.46],[93.49,7.6],[96.79,8],[100.69,8],[101.49,8.13],[105.29,8.4],[106.99,8.55],[108.69,8.82],[109.89,9],[117,9]],WORDS=[null,[0.86,1.17],[1.93,2.17],[2.91,3.17],[3.93,4.17],[4.93,5.17],[5.91,6.17],[6.91,7.09],[7.99,8.17],[8.93,9.0]];
  // The pace of a triggered transition against the film's (1 is the film's own), the longest one
  // may take in seconds (the fold and the dive play a little faster to fit), how long the hand-over
  // eases in, in seconds, the smallest scroll that counts as a trigger, in CSS pixels, and how far
  // past a chapter's words a fast scroll may stop and still settle on that chapter (half a notch).
  const PACE=1,LONGEST=9,EASE=.6,NUDGE=24,OVER=40;
  // The story's pace under a hand, against a transition's own (1): from CALM, when the hand is close, to BRISK, when it is NEAR to FAR chapters
  // ahead. SOFT is the least of it, against the way's average, where the film itself comes to rest. READ is how long a chapter's words stay
  // whole when the story passes through, in milliseconds. LEAVE: from a chapter that has been read it sets off this fast, while nothing but the
  // light moves yet, and is down to its pace when the words begin to go. TOP: never faster than this, in the glide's units (0 to 9) a second;
  // it is one and a half times the film's fastest moment. WALK: an arrow's pace. PUSH: a hand that has scrolled back to the top of the page and this
  // much farther, in CSS pixels, with no pause longer than PAUSE, in milliseconds, is taken there.
  const CALM=1.4,BRISK=2,NEAR=.35,FAR=1.6,SOFT=.5,READ=1100,LEAVE=3,TOP=.45,WALK=1.5,PUSH=2000,PAUSE=600;
  // How long the scroll must have been still before the journey plays on, in milliseconds.
  const AFTER_INPUT=110,AFTER_SCROLL=70,STALE=4000;
  const root=document.documentElement,still=matchMedia('(prefers-reduced-motion: reduce)');
  const S=u=>u<=0?0:u>=1?1:u*u*(3-2*u);

  // The film's curve, as playback.js draws it (build.py fails if the two ever differ).
  function film(seconds){
    let i=0;while(i<SHOTS.length-2&&seconds>=SHOTS[i+1][0])i++;
    const [a,x]=SHOTS[i],[b,y]=SHOTS[i+1],u=Math.max(0,Math.min(1,(seconds-a)/(b-a)));
    const prior=i?SHOTS[i-1]:[0,0],later=SHOTS[i+2]||[90,9];
    const m=i&&prior[1]!==x&&y!==x?(y-prior[1])*(b-a)/(b-prior[0]):0;
    const n=later[1]!==y&&y!==x?(later[1]-x)*(b-a)/(later[0]-a):0;
    return x+(y-x)*u*u*(3-2*u)+m*u*(1-u)*(1-u)-n*u*u*(1-u);
  }
  // Each chapter's hold in the film, [from, to] in seconds. Between two holds the curve only climbs.
  const hold=[];
  for(let i=0;i<SHOTS.length-1;i++){const [a,x]=SHOTS[i],[b,y]=SHOTS[i+1];if(x===y&&Number.isInteger(x))hold[x]=[a,b]}
  // The film's time for a story position on the way from chapter k to chapter k+1.
  function time(p,k){
    let lo=hold[k][1],hi=hold[k+1][0];
    for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(film(mid)<p)lo=mid;else hi=mid}
    return (lo+hi)/2;
  }
  // Where chapter k's words are fully in place, in story position.
  const words=k=>WORDS[k]||[k,k];

  // The pace of a transition at each place of the way, in the glide's units (0 to 9) a second, a hundred steps to a unit.
  const tempo=(()=>{
    const N=100,raw=[],out=[];
    for(let k=0;k<9;k++){
      const a=hold[k][1],b=hold[k+1][0],rate=PACE*Math.max(1,(b-a)/LONGEST),n=Math.ceil((b-a)*40),h=(b-a)/n,least=SOFT*(Glide.at(k+1)-Glide.at(k))/(b-a)*rate;
      for(let i=1,d=Glide.at(k);i<=n;i++){const e=Glide.at(film(a+h*i)),v=Math.max(least,(e-d)/h*rate);for(let j=Math.ceil(d*N);j<=e*N+1e-6;j++)raw[j]=v;d=e}
    }
    for(let j=0;j<=9*N;j++){let s=0,c=0;for(let i=Math.max(0,j-4);i<=Math.min(9*N,j+4);i++){if(raw[i]===undefined)continue;s+=raw[i];c++}out[j]=s/c}
    return d=>out[Math.max(0,Math.min(9*N,Math.round(d*N)))];
  })();
  // The words the story is among, and since when.
  let among=-1,since=-1e9;
  const zone=k=>k?words(k):[0,.1];
  function passing(x,now){
    const p=Glide.phase(x),k=Math.round(p),z=zone(k);
    if(p<z[0]||p>z[1])among=-1;else if(among!==k){among=k;since=now}
    // Back at the top of the scroll bar, with the story still on its way there, a second pull must not reload the page.
    const pull=x>.05?'contain':'';if(root.style.overscrollBehaviorY!==pull)root.style.overscrollBehaviorY=pull;
  }
  // How fast the story may run now, on its way from x to where the hand wants it. Only a hand is held to it.
  function most(x,to,now){
    if(!armed||loose)return Infinity;
    const pace=CALM+(BRISK-CALM)*S((Math.abs(to-x)-NEAR)/(FAR-NEAR));
    if(among>=0){
      const on=to>x,stay=(since+READ-now)/1000,mid=Glide.at(among),out=Glide.at(zone(among)[on?1:0]);
      if(stay<=0)return Math.min(TOP,(pace+(LEAVE-pace)*(1-S((x-mid)/(out-mid))))*tempo(x+(on?.06:-.06)));      // they have been read
      if(among>0&&among<9)return Math.min(CALM*tempo(x),Math.max(.05,Math.abs(out-x)/stay));
    }
    return Math.min(TOP,pace*tempo(x));
  }

  let way=null;      // the last way that played by itself: a finger on an arrow stops it before the arrow is pressed
  let loose=false;      // the page is zoomed in, and the story goes where the hand takes it
  // How far the hand has scrolled back without a pause, how far the top was when it began, and when it last moved the page. The story takes its time
  // on the way back too, but the top is a place people scroll to: who has scrolled that far and goes on is taken there out of the mist. Not so at the
  // end: a fast hand is soon there, and it is reading.
  let asked=0,high=0,stirred=-1e9;
  function upward(far){if(!asked)high=Glide.state().x*runway()/9;asked+=far}
  const wants=()=>asked>=high+PUSH;
  let play=null,af=0,armed=false,origin=0,mine=NaN,lastY=scrollY,dir=1,input=0,moved=0,resized=0,touching=false,pinched=false;
  // Passage is a top-level const in thread.js: a global, but not a property of window.
  const journey=()=>typeof Passage!=='undefined'&&Passage.active?Passage:null;
  const large=()=>!!window.visualViewport&&root.clientWidth/visualViewport.width>1.1;
  const usable=()=>!still.matches&&!document.hidden&&root.dataset.mode==='home'&&
    !root.classList.contains('watching')&&!large()&&!!journey()&&journey().active();
  const runway=()=>journey()?Passage.location(9):0;
  const here=y=>{const last=runway();return last>0?Glide.phase(Math.max(0,Math.min(1,y/last))*9):0};
  function wake(){if(!af)af=requestAnimationFrame(tick)}
  // Recent scroll positions. The browser may move the page before it hands over the wheel event,
  // so where a gesture began is read from just before the event's own time stamp.
  const trail=[[performance.now(),scrollY]];
  function before(t){
    for(let i=trail.length-1;i>=0;i--)if(trail[i][0]<=t)return trail[i][1];
    return trail[0][1];
  }
  // The visitor has the journey: whatever was playing stops where it is.
  function hand(e){
    if(!armed){origin=here(before(e.timeStamp));loose=large()}
    if(performance.now()-stirred>PAUSE)asked=0;
    if(play)way={to:play.to,sign:play.sign,pressed:play.pressed,t:performance.now()};
    armed=true;play=null;wake();
  }
  // The hand turns round while the story is still on its way to where it had got to: the story turns here. Against the end of the
  // scroll bar the hand can't get any farther, and wants the end.
  function turn(far){if((Glide.want()-Glide.state().x)*dir<-.004)Glide.take();else against(dir,far)}
  // Where nothing scrolls any more, the hand itself says how far it goes on (far).
  function against(dir,far){
    const g=Glide.state(),to=Glide.want();
    if(dir>0)asked=0;else if(g.bar<.001){upward(far);stirred=performance.now()}
    if(dir>0?g.bar>8.999&&to<8.99:g.bar<.001&&to>.01)Glide.level(g.bar);
  }
  // A finger takes hold of the story where it is. It runs on for a quarter of a second, so swipe after swipe is one motion.
  function grasp(){const g=Glide.state();if(Math.abs(Glide.want()-g.x)>Math.abs(g.v)*.25+.004)Glide.take(g.v*.25)}
  // Within one touch the story goes to where the finger is, so back to where it began is back to where it was. Only against the end of the scroll
  // bar, where nothing scrolls any more, has the finger to say so itself. Six pixels are a direction.
  let finger=0,course=0;
  addEventListener('touchmove',e=>{
    if(!e.touches||e.touches.length!==1||pinched)return;
    const y=e.touches[0].clientY,d=finger-y;
    if(d*course<=0&&Math.abs(d)<6)return;
    course=d>0?1:-1;finger=y;against(course,Math.abs(d)*3);      // three times as far as the finger: about what a swipe runs
  },{passive:true,capture:true});
  // The scroll bar goes back to where the story is.
  function anchor(y,sure){
    const last=runway();if(!(last>1)||root.classList.contains('watching'))return;
    if(y===undefined)y=Glide.state().x*last/9;
    // Where it was seen last (Safari's spring past an end is no other place), and where a way has put it since. Sure: a scroll of the browser's
    // own may still be running.
    if(sure||Math.abs(y-Math.max(0,Math.min(last,lastY)))>.5||Math.abs(y-mine)>.5){mine=y;window.scrollTo({top:y,behavior:'instant'})}
    Glide.level(y*9/last);
  }
  const quiet={passive:true,capture:true};
  // A wheel with Ctrl held is a zoom (and a trackpad pinch), not a scroll.
  addEventListener('wheel',e=>{if(e.deltaY&&!e.ctrlKey){dir=e.deltaY>0?1:-1;hand(e);turn(Math.abs(e.deltaY)*[1,33,600][e.deltaMode]);input=performance.now()}},quiet);
  addEventListener('touchstart',e=>{touching=true;pinched=!!e.touches&&e.touches.length>1;hand(e);grasp();course=0;if(e.touches&&e.touches[0])finger=e.touches[0].clientY},quiet);
  addEventListener('touchend',e=>{touching=!!(e.touches&&e.touches.length);input=performance.now()},quiet);
  addEventListener('touchcancel',()=>{touching=false;input=performance.now()},quiet);
  const ahead=['ArrowDown','PageDown',' ','End'],behind=['ArrowUp','PageUp','Home'];
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const t=e.target;if(t&&t.closest&&(t.closest('input,textarea,select,[contenteditable],dialog')||e.key===' '&&t.closest('button')))return;
    const on=ahead.includes(e.key),back=behind.includes(e.key);if(!on&&!back)return;
    if(e.key==='Home'||e.key==='End'){stop();return}      // the browser goes there, and the journey with it
    dir=back||e.key===' '&&e.shiftKey?-1:1;hand(e);turn(e.key==='ArrowUp'?40:600);input=performance.now();
  },quiet);
  addEventListener('scroll',()=>{moved=performance.now()},{passive:true});
  // The journey's paint reads the scroll position first thing in a frame, before it changes any
  // style, and hands it over here. Reading it anywhere else (in the scroll event, or later in the
  // frame) made the browser lay the page out again: 12 to 38 ms a frame during a transition.
  // A position this file did not set: note its direction, and stop playing if it moved the page.
  // It is handed over on every paint, moved or not: only a change is a scroll.
  function saw(y,end=Infinity){
    if(y===lastY)return;
    trail.push([performance.now(),y]);if(trail.length>16)trail.shift();
    if(!(Math.abs(y-mine)<=1.5)){
      const inside=v=>Math.max(0,Math.min(end,v)),d=inside(y)-inside(lastY);      // Safari springs back from the page's ends: no hand turned round
      if(d)dir=d>0?1:-1;
      if(d<0)upward(-d);else if(d)asked=0;
      stirred=performance.now();mine=NaN;
      if(play&&moved-resized>400)play=null;
    }
    lastY=y;
  }
  addEventListener('resize',()=>{resized=performance.now()},{passive:true});

  function tick(now){
    af=0;
    if(play)advance(now);
    else if(armed)consider(now);
    if(play||armed)wake();
  }
  // Once the scroll has been still for a moment, decide where the journey goes.
  function consider(now){
    // Zoomed in, the story goes where the hand takes it and stays there. The scroll bar is put right when all is still, never under the hand.
    const big=large();if(big&&!loose)grasp();loose=big;
    if(!usable()){
      if(big?touching||now-input<AFTER_INPUT||now-moved<AFTER_SCROLL||Glide.busy():touching&&root.classList.contains('watching'))return;
      const g=Glide.state();armed=false;if(root.dataset.mode==='home'&&Math.abs(g.bar-g.x)>.02)anchor();return;
    }
    if(!touching&&wants()&&here(Glide.state().x*runway()/9)>1.15){asked=0;journey().jump(0)}      // the hand may still be turning: it goes on from there (carry)
    if(touching||now-input<AFTER_INPUT||now-moved<(Glide.state().mode==='touch'?110:AFTER_SCROLL))return;
    armed=false;
    if(now-input<STALE)begin(now);else anchor();
  }
  function begin(now){
    // Where the story is decides where it goes; how far the hand got only says that it meant to go.
    const last=runway(),y=Glide.state().x*last/9,far=Glide.want()*last/9;
    if(!(last>1))return;
    if(y<=.5&&far<=.5||y>=last-.5&&far>=last-.5){anchor(y);return}
    const p=here(y),place=q=>Passage.location(q),rest=Math.round(origin),zoomed=pinched;pinched=false;
    // Scroll positions are whole pixels: a gesture that began within 2 px of a chapter began on it.
    const resting=Math.abs(place(origin)-place(rest))<2,from=resting?rest:origin,here0=resting&&Math.abs(y-place(rest))<2;      // the story has not left yet
    let to;
    if(zoomed)to=Math.round(p);   // two fingers: back to the chapter it was on
    else if(wants())to=0;   // it scrolled on against the top of the page, and is almost there
    else if(dir>0){
      const passed=Math.floor(p);
      if(passed>from&&y<=place(words(passed)[1])+OVER)to=passed;        // ran a little past it
      else if(resting&&Math.abs(far-place(rest))<NUDGE)to=rest;         // only a nudge
      else to=Math.min(9,here0?rest+1:Math.ceil(p));
    }else{
      const passed=Math.ceil(p);
      if(passed<from&&y>=place(words(passed)[0])-OVER)to=passed;
      else if(resting&&Math.abs(far-place(rest))<NUDGE)to=rest;
      else to=Math.max(0,here0?rest-1:Math.floor(p));
    }
    if(Math.abs(y-place(to))<.5)anchor(y);else go(to,y,now);
  }
  // From where the story is to chapter `to`, along the film's curve.
  function go(to,y,now,fast=0){
    const last=runway(),goal=Passage.location(to);if(Math.abs(y-goal)<.5){anchor(goal,!!fast);return}
    if(to>=hold.length-1?y>goal:to<=0&&y<goal){anchor(goal,true);return}   // past the last chapter or before the first, as after a phone is turned: no way leads there
    // The story runs a little behind the scroll bar (the glide): to carry on without a dip in its speed, the bar starts that much ahead of it.
    const g=Glide.state(),sign=goal>y?1:-1;
    y+=sign*Math.min(Math.abs(goal-y)-.4,Math.max(0,g.v*sign)*g.lag*last/9);anchor(y);
    const p=here(y),k=sign>0?to-1:to,a=hold[k][1],b=hold[k+1][0];
    // Chosen while the way to the chapter before was still running out: what is left of it is made up as this one begins.
    const gap=(sign>0?p<k:p>k+1)?Glide.at(sign>0?k:k+1)-Glide.at(p):0;
    const rate=PACE*(fast||1)*Math.max(1,(b-a)/LONGEST),tau=time(p,k);
    // It starts at the speed the picture already has, which fades while the film's own comes up.
    const v0=Math.max(0,g.v*sign);
    play={tau,k,gap,pressed:fast?now:0,end:sign>0?b:a,sign,rate,v0:fast&&among>=0?Math.max(v0,Math.min(TOP,LEAVE*tempo(g.x+sign*.06))):v0,to,start:now,last:now,span:last,sized:now};
  }
  function advance(now){
    if(!usable()){play=null;return}
    const dt=Math.min(.1,Math.max(0,(now-play.last)/1000));play.last=now;
    const share=S((now-play.start)/1000/EASE);
    play.tau+=play.sign*dt*share*play.rate;
    if(share<1&&play.v0>0)play.tau=time(Glide.phase(Glide.at(film(play.tau))+play.sign*play.v0*(1-share)*dt),play.k);
    const done=play.sign>0?play.tau>=play.end:play.tau<=play.end;
    // Where that is on the scroll bar, from the map alone: asking the page would read its layout.
    if(resized>play.sized){play.span=runway();play.sized=now}
    const y=(Glide.at(done?play.to:film(play.tau))-play.gap*(1-S((now-play.start)/2000/EASE)))*play.span/9;
    mine=y;window.scrollTo({top:y,behavior:'instant'});
    if(done)play=null;
  }
  function rest(){
    const now=performance.now();if(play||armed||now-moved<150||!usable()||!(runway()>1))return;   // something else has it
    const p=here(scrollY),near=Math.round(p),w=near?words(near):[0,.1];
    lastY=scrollY;go(p>=w[0]&&p<=w[1]?near:Math.ceil(p),scrollY,now);if(play)wake();
  }
  // The same for someone who left the journey between two chapters, through a link or the ask bar, and comes back to it.
  // So for someone who turned to another tab in the middle of a scroll, or looked closely and zooms out again, or changes the window at the end of a way.
  // Only where something was on its way, or this file has put the story where it is: a place the scroll bar was dragged to is left alone, and a phone's
  // address bar that folds away is no reason to set off.
  let back=0,left=false;
  const later=()=>{clearTimeout(back);back=setTimeout(()=>{back=0;if(root.dataset.mode==='home')rest()},700)};
  for(const way of ['hashchange','popstate'])addEventListener(way,later);
  const ours=()=>!!play||armed||mine===mine;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)left=ours()||!!back;else{if(armed)input=performance.now();if(left)later()}});
  addEventListener('resize',()=>{if(ours())later()},{passive:true});
  if(window.visualViewport)visualViewport.addEventListener('resize',()=>{if(loose&&!large()){loose=false;later()}});
  // A chapter comes out of the mist under a hand that scrolls already: the story is put there, and the hand goes on from it.
  function carry(n){
    if(!armed||!usable())return false;
    play=null;origin=n;asked=0;Glide.put(Glide.at(n));return true;
  }
  // Someone chose where to go (a chapter, an arrow, a link): whatever was playing by itself gives way.
  const stop=()=>{play=null;armed=false;if(root.dataset.mode==='home')anchor(undefined,true)};
  // Where a way that plays is going, or was until a finger stopped it a moment ago. Once that chapter's words stand in their place, it has got there.
  const bound=()=>{const b=play||(way&&performance.now()-way.t<900?way:null);return b&&b.to!==among?b:null};
  // The neighbour was chosen: the way there plays at once. False when it is no neighbour, or when that very way is playing already.
  function walk(to){
    const last=runway(),b=bound(),y=Glide.state().x*last/9;
    if(!usable()||!(last>1)||b&&b.to===to||Math.abs(to-here(y))>1.02&&!(among>=0&&Math.abs(to-among)===1))return false;
    armed=false;way=play=null;go(to,y,performance.now(),WALK);if(play)wake();
    return true;
  }
  return {
    film,hold,saw,rest,stop,most,passing,walk,bound,carry,
    pace:to=>{armed=false;way=play=null;go(to,Glide.state().x*runway()/9,performance.now());if(play)wake();return !!play},
    // for checks: whether a transition is playing, and where to
    state:()=>({playing:!!play,to:play?play.to:null,armed,origin,dir})
  };
})();
