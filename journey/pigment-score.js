/* The score (package P5). The music itself is written and rendered in work/pigment/score/ (render.py); this file plays it.

   Two uses of one piece of music:
   - The film has a track of its own, cut to its shots. It is streamed by an audio element that follows the film's clock, which is
     the slider (#position): it starts, pauses, jumps and closes with it, and rings out after the last second.
   - The scroll has layers that all go round together on one clock: the same twelve bars, the same tune on the same beats, over a
     different ground for each place. Moving between chapters cross-fades them. Nothing restarts: a layer that was away comes back in where
     it would have been. Between two chapters there is the ground, two notes that belong to every chord of the piece: dark and soft, and
     opened up, like an organ's swell box, for the fold and the dive.

   Silent until a visitor asks, or starts the film. Nothing is downloaded before that. A file that does not come is a silence, not
   an error. From disk (file://) scripts can't read files, so the same music plays through audio elements; so it does where there is no
   Web Audio at all.

   The contract, as before: toggle() turns the sound on or off and says which; cue(where) marks a place; travel(p,open,curve) follows
   the journey; hold(bool) pauses the film's music; chime(k) is one soft note. state() is for the checks. */
const ScoreFirst=(()=>{
  const Context=window.AudioContext||window.webkitAudioContext;
  const root=document.documentElement,disk=location.protocol==='file:'||!Context,HERE='assets/pigment/P5/';
  // Written by work/pigment/score/render.py with the files: lengths in seconds, and where each single note lies in notes.mp4.
  const MADE=/*MADE*/{"pre":0.25,"film":116.5,"loops":{"home":19.2,"gold":19.2,"heart":19.2,"noon":19.2,"rain":19.2,"night":19.2,"moons":19.2,"ground":9.6},"notes":{"A4":[0.0,3.3,69],"C#5":[3.3,3.3,73],"F5":[6.6,3.1,77],"A5":[9.7,2.9,81],"C#6":[12.6,2.7,85],"star":[15.3,2.7,88],"low":[18.0,5.2,38]}}/*END*/;
  const phone=Math.min(screen.width,screen.height)<=540||!!(navigator.connection&&navigator.connection.saveData);
  const url=name=>HERE+name+(phone?'-s':'')+'.mp4';
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),turn=(x,n)=>((x%n)+n)%n;

  /* ---------- what plays where: [story position, how much], joined by straight lines ---------- */
  const PLAN={
    home:[[0,1],[.2,.88],[.62,.82],[1,.85],[1.2,.85],[1.62,0],[5.5,0],[5.92,.7],[6.16,.7],[6.5,0],[8.45,0],[8.92,.75],[9,.75]],
    gold:[[.62,0],[1,.45],[1.18,.45],[1.55,0],[5.5,0],[5.94,.75],[6.16,.75],[6.5,0],[8.5,0],[8.95,.5],[9,.5]],
    heart:[[1.45,0],[1.9,1],[2.15,1],[2.48,0]],
    noon:[[2.34,0],[2.8,1],[3.15,1],[3.7,.45],[4.1,.45],[4.46,0]],
    rain:[[4.44,0],[4.9,1],[5.15,1],[5.58,0]],
    night:[[6.42,0],[6.86,1],[7.1,1],[7.36,0]],
    moons:[[7.78,0],[8,1],[8.12,1],[8.52,0]]
  };
  const UNDER=[[0,.08],[8.5,.08],[8.95,.36],[9,.36]],          // the ground, where it is meant to be heard by itself
    FULL=[[0,1],[3.15,1],[3.7,.6],[4.12,.6],[4.5,1],[9,1]];    // how full the music is: starting over is nearly bare
  const LAYERS=[...Object.keys(PLAN),'ground'],LEVEL=.60;
  function along(line,p){
    if(p<=line[0][0])return line[0][1];
    for(let i=1;i<line.length;i++)if(p<line[i][0]){const [a,x]=line[i-1],[b,y]=line[i];return x+(y-x)*(p-a)/(b-a)}
    return line[line.length-1][1];
  }
  // The pages behind the journey sound like the chapter they belong to; the rest are quiet home.
  const PAGES={map:1,story:2,shelter:3,copilot:5,lab:7,ship:8,contact:9},SILENT=['theater','board','invention','arcade'];
  // Each chapter's own way of starting the tune: the leap grows with the road. Half steps from A, and when, in beats of .8 s.
  const CELLS=[[0,5,7],[0,7,9],[5,4,0],[0,7,5],[0,5],[0,8,10],[0,9,12],[0,12,7],[0,5,6],[0,9,7,5]],WHEN=[0,.62,1.86,2.7];
  const CHIME=[0,2,5,7,9,12,14,17],KEYS=['A4','C#5','F5','A5','C#6'];

  let ac=null,master=null,bed,film=null,notes=null,hush=null;
  let on=false,held=true,paused=false,dragging=false,place='journey',p=0,open=0,curve=0,set=[-1,-1,-1],setAt=0;
  let epoch=null,timer=0,sleep=0,again=0,lastCue=-9,lastStar=0,asked=-999,ringing=0;
  let lead=.035,looks=0,begun=-9e9;      // how far ahead of the film to set the track down, because starting takes a moment
  const layers={};
  const slider=()=>document.getElementById('position'),watching=()=>root.classList.contains('watching');
  const now=()=>ac?ac.currentTime:performance.now()/1000,clock=()=>{const s=slider();return s?+s.value:0};

  /* ---------- gains: a node where there is one, an element's own volume where there is not ---------- */
  function gain(v,out){
    if(disk)return {is:v,want:v,tau:.3,run:0,node:null,set(){}};
    const node=ac.createGain();node.gain.value=v;node.connect(out);return {node,want:v};
  }
  function to(g,v,tau){
    g.want=v;
    if(g.node){const t=ac.currentTime,a=g.node.gain;a.cancelScheduledValues(t);a.setTargetAtTime(v,t,tau);return}
    g.tau=tau;
    if(!g.run)g.run=setInterval(()=>{
      g.is+=(g.want-g.is)*(1-Math.exp(-.04/g.tau));if(Math.abs(g.want-g.is)<.002){g.is=g.want;clearInterval(g.run);g.run=0}
      g.set();
    },40);
  }

  function build(){
    if(disk){master=gain(0);bed=gain(0);master.set=bed.set=()=>{LAYERS.forEach(volume);if(film)film.g.set()}}
    else{
      ac=new Context({latencyHint:'playback'});master=gain(0,ac.destination);bed=gain(0,master.node);
      // A call or a voice assistant can stop the sound while the page stays in front.
      ac.onstatechange=()=>{if(on&&!document.hidden&&ac.state!=='running'&&ac.state!=='closed')ac.resume().catch(()=>{})};
    }
    for(const name of LAYERS)layers[name]={name,long:MADE.loops[name],want:0,now:-1,state:'away',data:null,src:null,g:null,idle:0};
    const bar=slider();
    if(bar){
      bar.addEventListener('pointerdown',()=>{dragging=true;follow()});
      bar.addEventListener('input',()=>{asked=performance.now();looks=0;follow()});
    }
    for(const k of ['pointerup','pointercancel'])addEventListener(k,()=>{if(dragging){dragging=false;follow()}});
    // The film's own switch: html.watching comes and goes with it.
    let was=watching();
    new MutationObserver(()=>{const is=watching();if(is===was)return;was=is;if(is)enter();else leave()}).observe(root,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',wake);
  }

  /* ---------- the layers ---------- */
  async function bytes(name){const r=await fetch(url(name));if(!r.ok)throw new Error(name);return r.arrayBuffer()}
  function decode(data){return new Promise((yes,no)=>{const q=ac.decodeAudioData(data,yes,no);if(q&&q.then)q.then(yes,no)})}
  // Where a layer is in its round at a moment. The first one to arrive sets the clock, a breath before the tune begins.
  function phase(L,t){if(epoch===null)epoch=t+1.7;return MADE.pre+turn(t-epoch,L.long)}
  async function bring(L){
    if(L.state!=='away')return;
    L.state='coming';
    if(disk){strip(L);return}
    try{
      if(!L.data)L.data=await bytes(L.name);
      const buffer=await decode(L.data.slice(0));       // decoding takes the bytes away, so it gets a copy: a layer that was let go can come back
      if(L.state!=='coming')return;
      const src=ac.createBufferSource();src.buffer=buffer;src.loop=true;src.loopStart=MADE.pre;src.loopEnd=MADE.pre+L.long;
      if(!L.g){
        L.g=gain(0,bed.node);L.in=L.g.node;
        if(L.name==='ground'){L.box=ac.createBiquadFilter();L.box.type='lowpass';L.box.Q.value=.3;L.box.frequency.value=700;L.box.connect(L.g.node);L.in=L.box}
      }
      src.connect(L.in);
      const t=ac.currentTime+.06;src.start(t,phase(L,t));
      L.src=src;L.state='here';L.now=-1;mix();
    }catch(e){L.state='gone'}        // it stays silent
  }
  function drop(L){
    if(L.src){try{L.src.stop()}catch(e){}L.src.disconnect();L.src=null}
    if(L.els)for(const el of L.els)el.pause();
    L.state='away';
  }
  // From disk: two elements take turns, and each hands over to the other where the loop closes.
  function strip(L){
    if(!L.els){
      L.els=[0,1].map(()=>{const el=new Audio();el.preload='auto';el.volume=0;el.onerror=()=>{L.state='gone'};el.src=url(L.name);return el});
      L.g={is:0,want:0,tau:.3,run:0,node:null,set(){volume(L.name)}};
    }
    const start=(el,at)=>{try{el.currentTime=at}catch(e){}const q=el.play();if(q)q.catch(()=>{})};
    const go=()=>{
      if(L.state!=='coming')return;
      const el=L.els[0];
      el.addEventListener('playing',()=>{const at=phase(L,now());if(Math.abs(el.currentTime-at)>.07)el.currentTime=at},{once:true});   // an element starts late: put it on the beat
      start(el,phase(L,now()));L.state='here';L.now=-1;mix();
    };
    L.turn=0;L.share=[1,0];       // how much each of the two is heard
    if(L.els[0].readyState)go();else L.els[0].onloadedmetadata=go;
    clearInterval(L.watch);
    L.watch=setInterval(()=>{
      if(L.state==='away'||L.state==='gone'){clearInterval(L.watch);return}
      const k=L.turn,a=L.els[k],b=L.els[1-k],t=a.currentTime-MADE.pre-L.long;
      if(L.state==='here'&&!L.share[1-k]&&!a.paused&&t>-.2){start(b,Math.max(0,MADE.pre+t));L.share[1-k]=.01}
      if(L.share[1-k]){
        const x=Math.min(1,L.share[1-k]+.12);L.share[1-k]=x;L.share[k]=1-x;
        if(x>=1){a.pause();L.turn=1-k}
        volume(L.name);
      }
    },40);
  }
  function volume(name){
    const L=layers[name];if(!L||!L.els||!L.g)return;
    L.els.forEach((el,i)=>{el.volume=clamp(L.g.is*bed.is*master.is*Math.sqrt(L.share[i]))});
  }

  // How much of each layer belongs to where the visitor is.
  function aim(){
    let q=p,o=open,c=curve;
    const inner=place!=='journey',chapter=PAGES[place];
    if(inner){q=chapter==null?0:chapter;o=c=0}
    const want={};let sum=0;
    for(const k in PLAN){want[k]=along(PLAN[k],q);sum+=want[k]*want[k]}
    if(inner&&chapter==null){want.home=.8;sum=1}
    const lift=q<1.2?.65*c+.35*o:q>6.9&&q<8?o:0;
    if(q<1.2)want.home*=1-.25*lift;
    // Two layers cross at equal power, and what is missing between two chapters is the ground.
    const full=along(FULL,q);
    want.ground=Math.max(along(UNDER,q),.9*Math.sqrt(Math.max(0,full*full-sum)),lift*(q<1.2?.75:1));
    want.box=lift;
    return want;
  }
  function near(name,want){
    if(name==='ground'||want[name]>0)return true;
    if(place!=='journey')return false;
    for(let d=-.55;d<=.96;d+=.1)if(along(PLAN[name],clamp(p+d,0,9))>0)return true;
    return false;
  }
  function mix(){
    if(!on)return;
    const want=aim(),loud=!watching()&&!ringing&&!paused&&!document.hidden?LEVEL:0;
    if(bed.want!==loud)to(bed,loud,loud?.7:.35);
    for(const name of LAYERS){
      const L=layers[name];L.want=want[name]||0;
      if(L.state==='here'&&Math.abs(L.now-L.want)>.004){to(L.g,L.want,L.want>L.now?.45:.6);L.now=L.want}
      if(L.box&&Math.abs((L.lit||0)-want.box)>.01){L.lit=want.box;L.box.frequency.setTargetAtTime(700*Math.pow(10,want.box),ac.currentTime,.3)}
    }
    if(hush){
      // Sand and snow are heard while they are in the air: between two chapters, and only just.
      const d=p-Math.floor(p),air=place==='journey'?Math.sin(Math.PI*clamp((d-.12)/.76)):0,cold=p>5.4&&p<6.6||p>8.25;
      if(Math.abs(hush.flies-air)>.02){hush.flies=air;to(hush,air*.05,.4);hush.tone.frequency.setTargetAtTime(cold?2300:820,ac.currentTime,.8)}
    }
  }
  // Four times a second: bring what is close, let go of what is far, keep the film's music on the film's clock.
  function tick(){
    if(!on)return;
    if(watching()){keep();return}
    if(paused||document.hidden)return;
    const want=aim(),list=LAYERS.map(k=>layers[k]),here=list.filter(L=>L.state==='here'||L.state==='coming'),most=phone?5:9;
    for(const L of here)if(near(L.name,want))L.idle=0;else if(L.state==='here'&&++L.idle>(phone?6:40))drop(L);
    const next=list.filter(L=>L.state==='away'&&near(L.name,want)).sort((a,b)=>(want[b.name]||0)-(want[a.name]||0))[0];
    if(next&&here.filter(L=>L.state==='coming').length<2){
      if(here.length<most)bring(next);
      else{const far=here.find(L=>L.state==='here'&&!near(L.name,want));if(far)drop(far)}
    }
    if(!disk&&!notes&&here.some(L=>L.state==='here')){
      notes='coming';bytes('notes').then(decode).then(b=>{notes=b;air()}).catch(()=>{notes='gone'});
    }
    mix();twinkle();
  }

  /* ---------- single notes ---------- */
  // The nearest of the five, moved by a step or two, as a sampler does.
  function note(m,at,size,side=0,kind=''){
    if(!on||paused||document.hidden||watching()||!ac||!notes||!notes.getChannelData)return;
    const name=kind||KEYS.reduce((a,b)=>Math.abs(MADE.notes[b][2]-m)<Math.abs(MADE.notes[a][2]-m)?b:a);
    const [from,long,pitch]=MADE.notes[name],src=ac.createBufferSource(),g=ac.createGain(),pan=ac.createStereoPanner?ac.createStereoPanner():null;
    src.buffer=notes;src.playbackRate.value=Math.pow(2,(m-pitch)/12);g.gain.value=size;src.connect(g);
    if(pan){pan.pan.value=side;g.connect(pan);pan.connect(master.node)}else g.connect(master.node);
    src.start(at,from,long);src.onended=()=>{src.disconnect();g.disconnect();if(pan)pan.disconnect()};
  }
  // At night a star now and then, so the sky is never twice the same.
  function twinkle(){
    const much=layers.night.state==='here'?layers.night.want:0;
    if(much<.5||!ac||now()-lastStar<.7||Math.random()>.28)return;
    lastStar=now();note([86,88,93,91,84,81][Math.random()*6|0],now()+Math.random()*.2,(.05+.08*Math.random())*much,Math.random()*1.7-.85,'star');
  }
  // Wind, made here: noise is the one thing that costs more to send than to make. One short strip, read from two places.
  function air(){
    if(hush||!ac)return;
    const n=ac.sampleRate*3|0,k=4000,buf=ac.createBuffer(1,n,ac.sampleRate),a=buf.getChannelData(0);let x=0,y=0;
    for(let i=0;i<n;i++){x+=.11*(Math.random()*2-1-x);y+=.02*(x-y);a[i]=(x-y)*2.2}
    for(let i=0;i<k;i++){const u=i/k;a[i]=a[i]*Math.sqrt(u)+a[n-k+i]*Math.sqrt(1-u)}
    const tone=ac.createBiquadFilter();tone.type='bandpass';tone.Q.value=.35;tone.frequency.value=820;
    hush=gain(0,bed.node);hush.tone=tone;hush.flies=0;tone.connect(hush.node);
    for(const side of [-1,1]){
      const src=ac.createBufferSource(),pan=ac.createStereoPanner?ac.createStereoPanner():ac.createGain();
      if(pan.pan)pan.pan.value=side*.9;
      src.buffer=buf;src.loop=true;src.loopEnd=(n-k)/ac.sampleRate;src.connect(pan);pan.connect(tone);src.start(0,side<0?0:1.37);
    }
  }

  /* ---------- the film ---------- */
  function reel(){
    if(film)return;
    const el=new Audio();el.preload='auto';
    film={el,g:null,ready:false,gone:false,blob:false};
    if(disk)film.g={is:0,want:0,tau:.2,run:0,node:null,set(){el.volume=clamp(film.g.is*master.is)}},el.volume=0;
    else{film.g=gain(0,master.node);ac.createMediaElementSource(el).connect(film.g.node)}
    try{el.preservesPitch=el.webkitPreservesPitch=false}catch(e){}
    // A server that can't send a part of a file (the local preview can't) makes a track nobody can move about in. Then take it whole.
    const whole=async()=>{
      if(film.blob||disk){film.gone=true;return}
      film.blob=true;film.ready=false;
      try{const b=new Blob([await bytes('film')],{type:'audio/mp4'});el.src=URL.createObjectURL(b);el.load()}catch(e){film.gone=true}
    };
    el.addEventListener('error',whole);
    el.addEventListener('loadedmetadata',()=>{
      const s=el.seekable,far=s.length?s.end(s.length-1):0;
      if(!disk&&!film.blob&&far<MADE.film-2)whole();else{film.ready=true;follow()}
    });
    el.src=url('film');
  }
  function play(){const q=film.el.play();if(q)q.catch(()=>{});return q||Promise.resolve()}
  // Puts the track where the film is, and runs or rests it with the film. A jump is made in silence.
  function follow(){
    if(!film||!on)return;
    const el=film.el,busy=performance.now()-asked<150;
    clearTimeout(again);
    if(!watching()||held||dragging||busy||document.hidden){
      if(ringing)return;
      to(film.g,0,.05);again=setTimeout(()=>{if(film.g.want===0&&!el.paused)el.pause();if(busy)follow()},busy?170:240);return;
    }
    if(!film.ready||film.gone)return;
    const far=Math.abs(el.currentTime-clock());
    if(film.g.want>0&&!el.paused&&far>.12){to(film.g,0,.025);again=setTimeout(()=>{film.g.want=0;follow()},110);return}
    if(far>.06)try{el.currentTime=clock()+lead}catch(e){}
    play().then(()=>{
      if(!watching()||held||dragging||!on||performance.now()-asked<150)return;
      if(Math.abs(el.currentTime-clock())>.12)try{el.currentTime=clock()+lead}catch(e){}
      begun=performance.now();to(film.g,1,clock()<.7?.02:.12);
    }).catch(()=>{});
  }
  // The two clocks may part by a hair: lean the track back, too little to hear. By more than that: jump. Just after a start or a jump look
  // again, up to three times, and learn how late this machine is.
  function keep(){
    if(!film){reel();return}
    if(!film.ready||film.gone||held||dragging||document.hidden||performance.now()-asked<400)return;
    const el=film.el;
    if(el.paused){if(!el.ended)follow();return}
    if(el.seeking||film.g.want===0)return;
    const d=el.currentTime-clock(),size=Math.abs(d),fresh=looks<3&&performance.now()-begun<2600;
    if(size>(fresh?.12:.3)){if(fresh){looks++;lead=clamp(lead-d,.02,.45)}follow();return}
    const rate=size>.09?1-Math.sign(d)*.005:size<.02?1:el.playbackRate;
    if(el.playbackRate!==rate)el.playbackRate=rate;
  }
  function enter(){clearTimeout(ringing);ringing=0;looks=0;if(on){reel();mix()}}
  // Closed by hand it fades. At its end the last chord rings on by itself, and then the journey's own music comes back.
  function leave(){
    if(!film)return;
    const el=film.el,end=+(slider()?.max||0);
    clearTimeout(again);
    if(!el.paused&&film.g.want>0&&clock()>=end-.06&&el.currentTime>end-1){
      clearTimeout(ringing);ringing=setTimeout(()=>{ringing=0;if(!watching())el.pause();mix()},Math.max(0,MADE.film-el.currentTime)*1000+60);return;
    }
    to(film.g,0,.22);again=setTimeout(()=>{if(!watching())el.pause()},1100);mix();
  }

  /* ---------- the five calls ---------- */
  async function toggle(){
    if(!master)build();
    on=!on;clearTimeout(sleep);clearInterval(timer);
    if(on){
      if(watching()){reel();if(film.el.paused)play()}       // asked for inside the tap, as a phone requires
      if(ac&&ac.state!=='running')await Promise.race([ac.resume().catch(()=>{}),new Promise(f=>setTimeout(f,700))]);
      if(!on)return on;
      to(master,document.hidden?0:1,.12);clearInterval(timer);timer=setInterval(tick,250);
      if(watching())follow();
      tick();mix();
    }else{
      // Turned off by the film's own end: the last chord is still in the air, and the sound goes off when it has gone.
      const ring=film&&!film.el.paused&&clock()>=+(slider()?.max||0)-.06?Math.max(0,MADE.film-film.el.currentTime):0;
      const off=()=>{
        if(on)return;
        to(master,0,.25);
        sleep=setTimeout(()=>{if(on)return;if(film)film.el.pause();if(disk)for(const k of LAYERS)drop(layers[k]);if(ac)ac.suspend()},1500);
      };
      if(ring>.2){to(bed,0,.2);sleep=setTimeout(off,ring*1000)}else off();
    }
    return on;
  }
  function wake(){
    if(!on)return;
    clearTimeout(sleep);
    if(document.hidden){to(master,0,.12);follow();sleep=setTimeout(()=>{if(document.hidden&&ac)ac.suspend()},1200);return}
    if(ac&&ac.state!=='running')ac.resume().catch(()=>{});
    to(master,1,.3);if(watching())follow();mix();
  }
  function travel(at,o=0,c=0){
    p=at;open=o;curve=c;
    if(root.dataset.mode==='home'){place='journey';paused=false}
    if(!on||Math.abs(at-set[0])+Math.abs(o-set[1])+Math.abs(c-set[2])<.004||now()-setAt<.045)return;
    set=[at,o,c];setAt=now();mix();
  }
  function cue(where){
    const journey=root.dataset.mode==='home'||!root.dataset.mode,n=journey?clamp(Math.round(p),0,9):PAGES[where];
    place=journey?'journey':where;paused=SILENT.includes(where);
    if(!on)return;
    mix();
    if(paused||n==null||ringing||now()-lastCue<1.2)return;
    const t=now()+.04;lastCue=now();
    CELLS[n].forEach((k,i)=>note(69+k,t+WHEN[i]*.8+Math.random()*.012,.30-.035*i,(i-1)*.22));
    if(n===9)note(38,t+WHEN[3]*.8,.42,0,'low');       // the ground, for the first time
  }
  function hold(v){
    held=!!v;looks=0;if(!on)return;
    if(watching()&&!held){reel();if(film.el.paused)play()}
    follow();
  }
  return {toggle,cue,travel,hold,
    chime(k){note(69+CHIME[turn(k|0,8)],now()+.015,.26,(k%3-1)*.3)},
    state:()=>({on,held,paused,place,p,disk,phone,context:ac?ac.state:'none',ringing:!!ringing,notes:typeof notes==='string'?notes:notes?'here':'away',epoch,
      film:film?{at:film.el.currentTime,paused:film.el.paused,ready:film.ready,gone:film.gone,whole:film.blob,gain:film.g.want,rate:film.el.playbackRate}:null,
      layers:Object.fromEntries(LAYERS.map(k=>[k,layers[k]?{state:layers[k].state,want:+layers[k].want.toFixed(3)}:null]))})};
})();
;
/* J1, "Follows the picture": the sound of the whole journey (Sam, 2026-12-24: "J1 follows the picture is the best let's do that one").
   Written and rendered in next/ear/ (journey.py is the piece as he heard it, page.py cuts it for the page); this file plays it.

   - Where somebody stays, a scene goes round in two layers, its chords and its bass. They are not equally long, so together they come round only after many minutes. The chords breathe with the bass, a slow
     weather changes how bright and how full they are, and now and then something happens: the call, a glint, a drop, far thunder. When and what is left to chance, never the same twice in a row.
   - On the way from one scene to the next it is J1 itself, second for second, at the place where the picture is. A hand moves the story faster than the film does, and back as well: the sound is then laid down in
     short overlapping pieces, each where the picture is and joined where the waves agree (WSOLA), so its pitch stays. At the film's own pace the pieces are simply the recording.
   - Between the two there is no switch: both follow the story's place (p, 0 to 9), so going on, going back, stopping half way and jumping need nothing of their own.

   The same calls as the earlier score, which stays beside it as ScoreFirst: toggle, cue, travel, hold, chime, state. Silent and nothing loaded until somebody asks. From disk (file://) the earlier score plays. */
const Score=(()=>{
  'use strict';
  const first=typeof ScoreFirst==='undefined'?null:ScoreFirst,Context=window.AudioContext||window.webkitAudioContext,root=document.documentElement,HERE='assets/pigment/J1/';
  if(first&&(location.protocol==='file:'||!Context))return first;
  const phone=Math.min(screen.width,screen.height)<=540||!!(navigator.connection&&navigator.connection.saveData);
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),S=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},pick=a=>a[Math.random()*a.length|0],TAU=Math.PI*2;

  /* What belongs to each scene besides its layers. root: half steps from E to the note its chords stand on; the call is a fourth and a step above the fifth below it (B, E, F# over E).
     voice: who plays the call there. now: what may happen while somebody stays, and how often it is chosen. every: seconds between two of them. */
  const SCENES=[
    {root:0, voice:'star',   every:[11,24],now:{glint:3,call:1,swell:2}},
    {root:5, voice:'star',   every:[9,20], now:{glint:3,call:2,swell:1}},
    {root:4, voice:'horns',  every:[13,28],now:{swell:3,glint:1}},
    {root:3, voice:'kalimba',every:[2.6,7],now:{wood:7,call:2,harp:2}},
    {root:-2,voice:'kalimba',every:[9,21], now:{wood:2,harp:2,glint:1}},
    {root:0, voice:'horns',  every:[4,13], now:{drop:5,peg:5,thunder:2,swell:1}},
    {root:5, voice:'horns',  every:[10,22],now:{glint:3,call:2,swell:2}},
    {root:-2,voice:'star',   every:[5,15], now:{glint:5,call:2}},
    {root:0, voice:'horns',  every:[12,26],now:{swell:3,glint:1,call:1}},
    {root:0, voice:'horns',  every:[11,24],now:{call:2,wood:2,glint:2,swell:1}}
  ];
  const FIVE=[0,2,4,7,9];      // what may be heard over any chord of a scene: the five notes from its root
  const PAGES={map:1,story:2,shelter:3,copilot:5,lab:7,ship:8,contact:9},SILENT=['theater','board','invention','arcade'];
  const LEVEL=.60,GRAIN=.130,HOP=GRAIN/2,AHEAD=.24,BREATHE=7;

  let ac=null,master=null,bus=null,wet=null,made=null,making=null,on=false,held=true,paused=false,place='journey',p=0,seen=0,seenAt=0,speed=0,timer=0,sleep=0,strand=null,nextEvent=0,lastEvent='',thundered=-99,lastCue=-9,jumped=-9,events=0;
  const bank=new Map(),scenes=SCENES.map((s,k)=>({...s,k,here:false,g:0}));
  // The sound's clock moves in steps, and what it has made is heard later, on a wireless loudspeaker much later. This is the moment of the sound that is heard right now.
  let shift=null;
  function heard(){
    const w=performance.now()/1000,ts=ac.getOutputTimestamp?ac.getOutputTimestamp():null,o=ts&&ts.contextTime>0&&ts.performanceTime>0?ts.contextTime-ts.performanceTime/1000:ac.currentTime-(ac.outputLatency||ac.baseLatency||0)-w;
    shift=shift===null||Math.abs(o-shift)>.3?o:shift+(o-shift)*.08;return w+shift;
  }
  const now=()=>ac.currentTime,watching=()=>root.classList.contains('watching');
  const to=(param,v,tau)=>{const t=now();param.cancelScheduledValues(t);param.setTargetAtTime(v,t,tau)};
  const node=(v,out)=>{const g=ac.createGain();g.gain.value=v;if(out)g.connect(out);return g};

  /* ---------- the room everything is in ---------- */
  function build(){
    ac=new Context(phone?{latencyHint:'balanced',sampleRate:32000}:{latencyHint:'balanced'});
    ac.onstatechange=()=>{if(on&&!document.hidden&&ac.state!=='running'&&ac.state!=='closed')ac.resume().catch(()=>{})};      // a call or a voice assistant can stop the sound while the page stays in front
    const guard=ac.createDynamicsCompressor();guard.threshold.value=-7;guard.knee.value=6;guard.ratio.value=10;guard.attack.value=.004;guard.release.value=.22;guard.connect(ac.destination);
    master=node(0,guard);bus=node(LEVEL,master);
    // a long echo from side to side, for drops and wood
    const send=node(1),a=ac.createDelay(2),b=ac.createDelay(2),dull=ac.createBiquadFilter(),back=node(.52);a.delayTime.value=.36;b.delayTime.value=.36;dull.type='lowpass';dull.frequency.value=2400;
    const left=side(-.7),right=side(.7);send.connect(a);a.connect(left);a.connect(b);b.connect(right);b.connect(dull);dull.connect(back);back.connect(a);left.connect(bus);right.connect(bus);wet=send;
    document.addEventListener('visibilitychange',wake);
  }
  function side(x){if(!ac.createStereoPanner)return node(1);const n=ac.createStereoPanner();n.pan.value=clamp(x,-1,1);return n}

  /* ---------- the recordings: brought when they are near, let go when they are far ---------- */
  function bring(name){
    let b=bank.get(name);if(b){b.used=performance.now();return b.buffer||null}
    b={used:performance.now(),buffer:null,gone:false};bank.set(name,b);
    (async()=>{try{const r=await fetch(HERE+name,{signal:window.AbortSignal&&AbortSignal.timeout?AbortSignal.timeout(20000):undefined});if(!r.ok)throw Error(name+' '+r.status);const data=await r.arrayBuffer();b.buffer=await new Promise((yes,no)=>{const q=ac.decodeAudioData(data,yes,no);if(q&&q.then)q.then(yes,no)})}catch(e){b.gone=true;console.warn('J1: '+e);setTimeout(()=>{if(bank.get(name)===b)bank.delete(name)},5000)}})();      // a recording that didn't come is asked for again
    return null;
  }
  function tidy(){const t=performance.now();for(const [name,b] of bank)if(b.buffer&&name!==made.notes_file&&t-b.used>(phone?6000:45000))bank.delete(name)}

  /* ---------- a scene where somebody stays ---------- */
  function wakeScene(s){
    const m=made.scenes[s.k],c=bring(m.chords.file),b=m.bass?bring(m.bass.file):null;if(!c||m.bass&&!b)return false;
    const round=(buffer,part,out)=>{const src=ac.createBufferSource();src.buffer=buffer;src.loop=true;src.loopStart=part.pre;src.loopEnd=part.pre+part.long;src.connect(out);src.start(now()+.03,part.pre+Math.random()*part.long);return src};
    s.out=node(0,bus);s.full=node(1,s.out);s.top=ac.createBiquadFilter();s.top.type='highshelf';s.top.frequency.value=1500;s.top.connect(s.full);s.src=[];
    if(b){
      // the chords sink a little where the bass speaks, and rise when it opens: its own loudness moves them
      const dip=ac.createBiquadFilter();dip.type='peaking';dip.frequency.value=420;dip.Q.value=.5;dip.gain.value=-BREATHE;dip.connect(s.top);s.low=node(1,s.out);
      const ear=ac.createBiquadFilter(),turn=ac.createWaveShaper(),smooth=ac.createBiquadFilter(),much=node(BREATHE/Math.max(.001,m.bass.top)),curve=new Float32Array(257);for(let i=0;i<257;i++)curve[i]=Math.abs(i/128-1);
      ear.type='bandpass';ear.frequency.value=420;ear.Q.value=.5;turn.curve=curve;smooth.type='lowpass';smooth.frequency.value=7;ear.connect(turn);turn.connect(smooth);smooth.connect(much);much.connect(dip.gain);
      const src=round(b,m.bass,s.low);src.connect(ear);s.src.push(src,round(c,m.chords,dip));
    }else{s.low=null;s.src.push(round(c,m.chords,s.top))}
    s.from=Math.random()*400;s.g=0;s.idle=0;s.here=true;return true;
  }
  function sleepScene(s){s.here=false;const gone=s.src,out=s.out;to(out.gain,0,.12);setTimeout(()=>{for(const q of gone){try{q.stop()}catch(e){}q.disconnect()}out.disconnect()},900)}
  // slow weather: three waves that never meet again, so that a scene is brighter, fuller or barer than a minute ago
  function weather(s,t){t+=s.from;const w=(Math.sin(TAU*t/23.3)+Math.sin(TAU*t/37.9+1)+Math.sin(TAU*t/61.7+2))/3,v=(Math.sin(TAU*t/29.1+4)+Math.sin(TAU*t/53.3+5))/2;s.top.gain.setTargetAtTime(3.2*w,now(),1.4);s.full.gain.setTargetAtTime(Math.pow(10,1.6*v/20),now(),1.4);if(s.low)s.low.gain.setTargetAtTime(Math.pow(10,(-1.2-2.6*w*v+1.4*v)/20),now(),1.4)}

  /* ---------- the way between two scenes: J1 at the place of the picture ---------- */
  const film=()=>window.Cue&&Cue.film&&Cue.hold?Cue:null;
  // how much of the way from k to k+1 has passed, in the film's own time (0 to 1)
  function part(p,k){
    const own=!k&&window.Unroll&&Unroll.uses()?Unroll:null;if(own)return clamp((own.clock(p)-.15)/made.long[0]);      // the page folds more slowly than the clip J1 was written for: Unroll says where its picture is
    const f=film();if(!f){let a=0,b=1;for(let i=0;i<22;i++){const m=(a+b)/2;if(m*m*(3-2*m)<p-k)a=m;else b=m}return (a+b)/2}
    const from=f.hold[k][1],till=f.hold[k+1][0];let a=from,b=till;for(let i=0;i<24;i++){const m=(a+b)/2;if(f.film(m)<p)a=m;else b=m}return ((a+b)/2-from)/(till-from);
  }
  const HANN=new Float32Array(65);for(let i=0;i<65;i++)HANN[i]=.5-.5*Math.cos(TAU*i/64);
  function open(k,buffer){
    // a thin copy, 8000 numbers a second, to find where waves agree
    const step=Math.max(1,Math.round(buffer.sampleRate/8000)),n=Math.floor(buffer.length/step),thin=new Float32Array(n),L=buffer.getChannelData(0),R=buffer.getChannelData(buffer.numberOfChannels-1);for(let i=0;i<n;i++){let v=0;for(let j=0;j<step;j++)v+=L[i*step+j]+R[i*step+j];thin[i]=v}
    return {k,buffer,thin,fine:buffer.sampleRate/step,out:node(0,bus),next:now()+.04,at:-1,g:0,far:0,rate:speed<0?-1.4:1.4,trail:[],laid:[]};
  }
  function agree(s,want,goesOn){
    const r=s.fine,n=Math.round(HOP*r),a=Math.round(goesOn*r),reach=Math.round(.011*r),c=Math.round(want*r),x=s.thin;if(a<0||a+n>=x.length)return want;let best=-1e9,at=c;
    for(let d=-reach;d<=reach;d++){const b=c+d;if(b<0||b+n>=x.length)continue;let xy=0,yy=1e-9;for(let i=0;i<n;i+=2){const v=x[b+i];xy+=x[a+i]*v;yy+=v*v}const q=xy/Math.sqrt(yy);if(q>best){best=q;at=b}}
    return at/r;
  }
  function lay(s,target,rate){
    const t=now(),h=heard();if(s.next<t+.01)s.next=t+.02;
    while(s.laid.length>1&&s.laid[1][0]<=h)s.laid.shift();if(s.laid.length&&s.laid[0][0]<=h)s.far=s.laid[0][1]+(h-s.laid[0][0])-target;      // how far what is heard is from the picture
    while(s.next<t+AHEAD){
      // each piece fades in and out: its middle, HOP after its beginning, is what one hears of it, and that belongs to the picture of that moment
      const want=clamp(target+rate*(s.next-h+HOP)-HOP,0,s.buffer.duration-GRAIN-.01),goesOn=s.at<0?want:s.at+HOP,off=want-goesOn;
      const from=s.at<0?want:Math.abs(off)<.045&&rate>.90&&rate<1.12?goesOn:clamp(agree(s,want,goesOn),0,s.buffer.duration-GRAIN-.01);      // near the film's pace it is the recording, untouched
      const src=ac.createBufferSource(),g=ac.createGain();src.buffer=s.buffer;g.gain.value=0;g.gain.setValueCurveAtTime(HANN,s.next,GRAIN);src.connect(g);g.connect(s.out);src.start(s.next,from,GRAIN+.02);src.onended=()=>{src.disconnect();g.disconnect()};s.laid.push([s.next,from]);s.at=from;s.next+=HOP;
    }
  }
  function close(s){to(s.out.gain,0,.08);const o=s.out;setTimeout(()=>o.disconnect(),700)}

  /* ---------- single notes ---------- */
  function note(kind,name,half,when,size,pan=0,echo=0){
    const b=made&&bring(made.notes_file),m=made&&made.notes[kind+' '+name];if(!b||!m)return;
    const src=ac.createBufferSource(),g=node(size),s=side(pan);src.buffer=b;src.playbackRate.value=Math.pow(2,half/12);src.connect(g);g.connect(s);s.connect(bus);if(echo){const e=node(echo*size);src.connect(e);e.connect(wet)}src.start(when,m[0],m[1]);
  }
  // any note of the scene on a voice that was recorded on a few: the nearest one, bent by a step or two
  function near(kind,pitch){let best=null;for(const key in made.notes){const [w,n]=key.split(' ');if(w===kind&&(!best||Math.abs(made.notes[key][2]-pitch)<Math.abs(made.notes[best][2]-pitch)))best=key}return [best.split(' ')[1],pitch-made.notes[best][2]]}
  function tone(kind,pitch,when,size,pan,echo){while(kind==='horns'&&pitch>68)pitch-=12;const [n,h]=near(kind,pitch);note(kind,n,h,when,size,pan,echo)}
  function call(s,when,size=1){const base=(s.voice==='horns'?59:71)+(s.root>3?s.root-12:s.root),gap=s.voice==='star'?1.05:s.voice==='horns'?.78:.62,v={star:.34,horns:.30,kalimba:.42}[s.voice]*size;[0,5,7].forEach((h,i)=>tone(s.voice,base+h,when+i*gap+Math.random()*.02,v*(1-.06*i),(i-1)*.25,s.voice==='kalimba'?.25:0))}
  const HAPPENS={
    glint(s,t){const n=1+(Math.random()*2|0);for(let i=0;i<n;i++)tone('star',76+s.root+pick(FIVE)+(Math.random()<.3?12:0)-(s.root>3?12:0),t+i*(.3+Math.random()*.9),.10+.14*Math.random(),Math.random()*1.6-.8,.3)},
    call(s,t){call(s,t,.8)},
    swell(s,t){tone('horns',52+s.root+pick([0,7,4])+(s.root<0?12:0),t,.15+.08*Math.random(),Math.random()*.8-.4)},
    wood(s,t){const n=1+(Math.random()*2.4|0);let q=71+s.root+pick([0,-3,2,5]);for(let i=0;i<n;i++){tone('kalimba',q,t,.20+.16*Math.random(),Math.random()*.9-.45,.22);t+=pick([.3,.45,.6,.9]);if(Math.random()<.55)q=71+s.root+pick([0,-3,2,5,7])}},
    harp(s,t){tone('harp',52+s.root+pick([0,7]),t,.24);if(Math.random()<.6)tone('harp',52+s.root+pick([12,16,19]),t+.06,.18,.2)},
    drop(s,t){const n=1+(Math.random()*3|0);for(let i=0;i<n;i++){tone('drop',71+s.root+pick(FIVE),t,.10+.12*Math.random(),Math.random()*1.6-.8,.7);t+=.15+Math.random()*.9}},
    peg(s,t){const n=1+(Math.random()<.3?1:0);for(let i=0;i<n;i++){tone('marimba',59+s.root+pick(FIVE)+(Math.random()<.35?12:0),t,.26+.20*Math.random(),Math.random()*1.3-.65,.25);t+=.5+Math.random()*1.1}},      // a single wooden drop
    thunder(s,t){thundered=now();note('thunder','E1',Math.random()*2-1,t,.34+.2*Math.random(),Math.random()*.8-.4)}
  };
  function happen(s){
    const t=now();if(t<nextEvent)return;
    const names=Object.keys(s.now).filter(k=>(k!==lastEvent||Object.keys(s.now).length<2)&&(k!=='thunder'||t-thundered>18+Math.random()*30));let r=Math.random()*names.reduce((a,k)=>a+s.now[k],0),name=names[0];for(const k of names){r-=s.now[k];if(r<=0){name=k;break}}
    HAPPENS[name](s,t+.05);lastEvent=name;events++;const [a,b]=s.every;nextEvent=t+a+Math.random()*(b-a);
  }

  /* ---------- thirty times a second: what is heard where the story is ---------- */
  function step(){
    if(!on||!made||document.hidden)return;
    const inner=place!=='journey',chapter=PAGES[place],q=clamp(inner?chapter==null?0:chapter:p,0,9),stop=paused||held&&watching(),t=now();
    const v=(q-seen)/Math.max(.001,t-seenAt);if(Math.abs(q-seen)>.30){jumped=t;speed=0;nextEvent=Math.max(nextEvent,t+4)}else speed+=(v-speed)*.35;seen=q;seenAt=t;
    const k=Math.min(8,Math.floor(q+1e-6)),d=q-k,between=!inner&&d>.004&&d<.996,u=between?part(q,k):d>=.996?1:0;
    // the way itself: while the picture moves
    const moves=between&&!stop&&t-jumped>.35&&Math.abs(speed)>.012,file=made.changes[k];if(!inner)bring(file.file);let way=0;
    if(bus.want!==(watching()?1:LEVEL)){bus.want=watching()?1:LEVEL;to(bus.gain,bus.want,.4)}
    if(moves||strand){
      if(strand&&(strand.k!==k&&between||!moves&&strand.g<.02)){close(strand);strand=null}
      const buffer=bring((strand?made.changes[strand.k]:file).file);      // only now: whoever passes a chapter without a stop is already in the next change, with another recording
      if(moves&&!strand&&buffer)strand=open(k,buffer);
      if(strand){
        const at=.25+made.long[strand.k]*(strand.k===k?u:u<.5?1:0),w=performance.now()/1000,dt=w-(strand.lastAt??w-.033);strand.trail.push([w,at]);while(strand.trail.length>2&&w-strand.trail[0][0]>.22)strand.trail.shift();const [w0,at0]=strand.trail[0],rate=w-w0>.05?(at-at0)/(w-w0):null;
        if(rate!==null)strand.rate+=(clamp(rate,-3,3)-strand.rate)*(1-Math.exp(-dt/.06));strand.lastAt=w;
        const past=q>=k+.996||!between&&d<.5;way=past?0:S(0,.055,u)*(1-S(.93,1,u))*(moves?1:0);if(strand.want!==way){to(strand.out.gain,way,way>strand.g?.10:.42);strand.want=way}strand.g+=(way-strand.g)*.12;lay(strand,at,strand.rate);
      }
    }
    // the scenes on both sides
    for(const s of scenes){
      let g=0;if(!stop){if(!between)g=Math.round(q)===s.k?1:0;else if(s.k===k)g=Math.cos(d*Math.PI/2);else if(s.k===k+1)g=Math.sin(d*Math.PI/2);if(between)g*=1-.92*way*(strand&&strand.g>.2?1:0)}
      const close_=Math.abs(s.k-q)<(phone?1.05:1.7);
      if(!s.here){if(close_&&!stop){const m=made.scenes[s.k];if(g>0||Math.abs(s.k-q)<1.2)(wakeScene(s)||0);else{bring(m.chords.file);if(m.bass)bring(m.bass.file)}}if(!s.here)continue}
      if(Math.abs(g-s.g)>.004){to(s.out.gain,g,g>s.g?(t-jumped<1.5?.55:.38):(t-jumped<1.5?.28:.32));s.g=g}
      const m=made.scenes[s.k];bring(m.chords.file);if(m.bass)bring(m.bass.file);weather(s,t);
      s.idle=g>0||close_?0:s.idle+1;if(s.idle>60)sleepScene(s);
      if(g===1&&!between&&!strand&&!watching()&&t-jumped>2)happen(s);
    }
  }

  /* ---------- the calls the page makes ---------- */
  async function toggle(){
    if(!ac)build();on=!on;clearTimeout(sleep);clearInterval(timer);
    if(on){
      if(ac.state!=='running')await Promise.race([ac.resume().catch(()=>{}),new Promise(f=>setTimeout(f,700))]);
      if(!on)return on;
      if(!made){making=making||fetch(HERE+'j1.json',{signal:window.AbortSignal&&AbortSignal.timeout?AbortSignal.timeout(20000):undefined}).then(r=>{if(!r.ok)throw Error('j1.json '+r.status);return r.json()});try{made=await making;bring(made.notes_file)}catch(e){console.warn('J1: '+e);making=null}}
      seen=p;seenAt=now();nextEvent=now()+5;to(master.gain,document.hidden?0:1,.18);timer=setInterval(()=>{step();if(Math.random()<.01)tidy()},33);step();
    }else{to(master.gain,0,.25);sleep=setTimeout(()=>{if(on)return;if(strand){close(strand);strand=null}for(const s of scenes)if(s.here)sleepScene(s);setTimeout(()=>{if(!on)ac.suspend()},1000)},1500)}
    return on;
  }
  function wake(){
    if(!on)return;clearTimeout(sleep);
    if(document.hidden){to(master.gain,0,.12);sleep=setTimeout(()=>{if(document.hidden)ac.suspend()},1200);return}
    if(ac.state!=='running')ac.resume().catch(()=>{});seen=p;seenAt=now();to(master.gain,1,.35);
  }
  function travel(at){p=at;if(root.dataset.mode==='home'){place='journey';paused=false}}
  function cue(where){
    const journey=root.dataset.mode==='home'||!root.dataset.mode;place=journey?'journey':where;paused=SILENT.includes(where);
    if(!on||!made||paused||watching()||now()-lastCue<2)return;
    // somebody has jumped here: the scene says its name. Who came by the way itself has heard it on the way.
    if(now()-jumped<1.2||!journey){lastCue=now();const n=journey?clamp(Math.round(p),0,9):PAGES[where];if(n!=null)call(scenes[n],now()+.5)}
  }
  return {toggle,cue,travel,hold(v){held=!!v},
    chime(k){if(on&&made&&!document.hidden){const s=scenes[clamp(Math.round(seen),0,9)];tone('kalimba',71+s.root+FIVE[((k|0)%5+5)%5],now()+.015,.34,(k%3-1)*.3,.15)}},
    state:()=>({on,held,paused,place,p,phone,context:ac?ac.state:'none',ready:!!made,events,strand:strand?{k:strand.k,g:+strand.g.toFixed(2),rate:+(strand.rate||0).toFixed(2),far:+strand.far.toFixed(3)}:null,scenes:scenes.filter(s=>s.here).map(s=>[s.k,+s.g.toFixed(2)]),bank:[...bank].map(([n,b])=>n+(b.buffer?'':b.gone?' gone':' coming')),first}),
    _tap(){return {ac,master}}};
})();
