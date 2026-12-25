/* Glide. How the journey answers the scroll wheel.

   The map. How far you scroll for each stretch of the journey. work/lumen/pace.py measures how much
   the picture changes at every step and builds the map from that, so a turn of the wheel moves the
   picture by about the same amount wherever you are, and the words stay still long enough to read.

   The glide. The journey follows the scroll bar with a little weight, the way a camera on a fluid
   head follows a pan: a wheel's separate notches become one continuous motion that eases in and
   settles. It runs in scroll distance, not in story position, so the glide keeps the map's pace.
   Trackpads and touch already move smoothly and get a lighter hand. Jumps, resizes and the film
   are followed exactly, and reduced motion turns the glide off.

   The story's own pace. A hand can scroll twenty times as fast as the story was drawn to run. While it
   does, the story follows at a pace of its own (Cue.most) and what the hand scrolled too far is let go. */
window.Glide=(()=>{
  // Filled in by work/lumen/build.py from work/lumen/pacing.json.
  const MAP=[0.0,0.01493,0.03164,0.05095,0.07317,0.0984,0.12648,0.15698,0.18915,0.22215,0.25532,0.28841,0.32162,0.35545,0.39042,0.42681,0.46447,0.50266,0.54032,0.57661,0.61127,0.64463,0.6772,0.70942,0.74157,0.77392,0.80679,0.84062,0.87588,0.91293,0.95177,0.99198,1.03273,1.07289,1.11118,1.14649,1.17825,1.20669,1.23255,1.25667,1.27961,1.30158,1.32266,1.34319,1.36346,1.38328,1.40266,1.42206,1.4418,1.46149,1.48007,1.49642,1.51033,1.52254,1.53408,1.54582,1.55839,1.57234,1.588,1.60558,1.62535,1.64732,1.6711,1.69608,1.72164,1.7472,1.77237,1.79695,1.82079,1.8437,1.86551,1.88626,1.90616,1.92556,1.94467,1.96362,1.98239,2.00091,2.01902,2.03659,2.0536,2.07012,2.08632,2.10247,2.11883,2.13557,2.15276,2.17038,2.18827,2.20619,2.22391,2.24122,2.258,2.27422,2.28989,2.30537,2.32187,2.3404,2.35988,2.3792,2.39823,2.41712,2.43604,2.45516,2.47478,2.49527,2.51696,2.53975,2.56257,2.58431,2.6054,2.62644,2.64737,2.66808,2.6887,2.70956,2.73117,2.75409,2.77894,2.80632,2.83679,2.87055,2.90728,2.94614,2.98617,3.02666,3.06723,3.10743,3.14624,3.18228,3.21451,3.24293,3.26841,3.29211,3.31493,3.33734,3.35949,3.38146,3.40331,3.42502,3.44634,3.46697,3.48667,3.50543,3.52335,3.54061,3.55734,3.57356,3.58936,3.60498,3.6207,3.6368,3.65366,3.67168,3.69125,3.71255,3.7355,3.75952,3.78315,3.80529,3.82703,3.84972,3.87371,3.89893,3.92526,3.95266,3.98121,4.01104,4.04217,4.07446,4.10764,4.14146,4.17567,4.20989,4.24347,4.27575,4.30633,4.33503,4.36174,4.38619,4.408,4.42702,4.44355,4.45836,4.47245,4.48678,4.50212,4.5189,4.53718,4.55683,4.57756,4.59899,4.62065,4.64207,4.66278,4.68249,4.70188,4.72162,4.74093,4.75925,4.77701,4.79466,4.81254,4.83091,4.85018,4.87086,4.89346,4.91806,4.9434,4.96798,4.99254,5.01813,5.04494,5.07286,5.10182,5.13177,5.16262,5.19412,5.22597,5.25795,5.29001,5.32227,5.35492,5.38803,5.42151,5.45507,5.48845,5.52165,5.5547,5.58725,5.61861,5.64831,5.67662,5.70439,5.73235,5.76072,5.78934,5.8179,5.84615,5.87387,5.90091,5.92716,5.95262,5.97723,6.00079,6.0232,6.04534,6.06793,6.08979,6.11024,6.12982,6.1491,6.16832,6.18758,6.207,6.22669,6.24675,6.26693,6.28617,6.30367,6.32068,6.3386,6.35772,6.37787,6.39873,6.41999,6.44134,6.46248,6.48313,6.50309,6.52235,6.54113,6.55996,6.57981,6.60219,6.62888,6.66109,6.69863,6.73976,6.78173,6.82172,6.85784,6.8898,6.9187,6.94617,6.97339,7.00081,7.02827,7.05531,7.08133,7.10584,7.1286,7.14962,7.16902,7.18725,7.20571,7.22544,7.24532,7.26428,7.28245,7.30018,7.31775,7.33533,7.35303,7.3709,7.38907,7.40778,7.42716,7.44632,7.46432,7.48231,7.50159,7.52234,7.54425,7.56693,7.58998,7.61305,7.63577,7.65783,7.67917,7.70021,7.72232,7.74799,7.78011,7.82,7.86618,7.91571,7.96669,8.01821,8.06778,8.11097,8.1447,8.16978,8.18966,8.20769,8.22579,8.24465,8.26442,8.28503,8.30622,8.32759,8.34868,8.36911,8.38872,8.40841,8.43197,8.4619,8.49354,8.52292,8.55065,8.57895,8.61012,8.64568,8.68474,8.72127,8.74935,8.77189,8.79336,8.81481,8.83632,8.8582,8.88101,8.90526,8.9312,8.95879,8.98781,9.01793,9.04884,9.08024,9.11196,9.14392,9.17601,9.20808,9.23995,9.27152,9.3029,9.33434,9.36611,9.39845,9.43162,9.4658,9.50116,9.53787,9.5763,9.61702,9.66047,9.70643,9.75393,9.80182,9.8496,9.89787,9.94794,10.00099,10.05737,10.11639,10.17642,10.235,10.28925,10.33745,10.38193,10.42437,10.46,10.48733,10.5099,10.53084,10.55177,10.57369,10.59748,10.62368,10.65255,10.6846,10.71955,10.75601,10.79221,10.82656,10.85812,10.88681,10.91355,10.94006,10.96869,11.00188,11.04114,11.08599,11.13386,11.18123,11.22559,11.26656,11.30534,11.34317,11.3802,11.41573,11.44922,11.48108,11.51236,11.54361,11.57444,11.60407,11.63216,11.65902,11.68508,11.71048,11.73507,11.75871,11.78131,11.8031,11.82635,11.85946,11.90915,11.96808,12.02819,12.08791],STEP=0.02,RUNWAY=12.0879;
  const end=MAP.length-1,total=MAP[end];

  // Story position (0 to 9) to scroll distance (0 to 9), and back.
  function at(p){
    const f=Math.max(0,Math.min(end,p/STEP)),i=Math.min(end-1,Math.floor(f));
    return (MAP[i]+(MAP[i+1]-MAP[i])*(f-i))*9/total;
  }
  function phase(d){
    const want=Math.max(0,Math.min(9,d))*total/9;
    let lo=0,hi=end;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(MAP[mid]<=want)lo=mid;else hi=mid}
    const span=MAP[hi]-MAP[lo];
    return Math.min(9,(lo+(span>0?(want-MAP[lo])/span:0))*STEP);
  }

  // How long the journey takes to catch up with the scroll bar, in seconds, by kind of input.
  const weight={notch:.16,fine:.08,touch:.05};
  let mode='notch',x=0,v=0,then=0,exact=true,moving=false;
  // The scroll bar as it was last read, and how far beside it the hand is now: it took hold of the story, not of the bar.
  let bar=0,beside=0;
  function want(){
    const to=bar+beside;if(to<0)beside=-bar;else if(to>9)beside=9-bar;
    return Math.max(0,Math.min(9,bar+beside));
  }
  // How long the story takes to come up to its pace, and to come down to it, in seconds.
  const UP=.16,DOWN=.16,tell=now=>{if(window.Cue&&Cue.passing)Cue.passing(x,now)};
  const quiet={passive:true,capture:true};
  // A mouse wheel moves in notches: whole lines, a large step, or the old 120-unit click.
  // Trackpads send a stream of small steps and are already smooth.
  addEventListener('wheel',e=>{
    const click=e.wheelDeltaY&&e.wheelDeltaY%120===0;
    mode=e.deltaMode!==0||Math.abs(e.deltaY)>=50||click?'notch':'fine';
  },quiet);
  addEventListener('touchstart',()=>{mode='touch'},quiet);
  addEventListener('keydown',()=>{mode='notch'},quiet);
  addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')mode='notch'},quiet);

  // One step of a critically damped spring toward the scroll bar: it starts from rest, never
  // overshoots, and carries its speed from one notch into the next.
  function follow(at,opt){
    const now=performance.now();
    let dt=(now-then)/1000;then=now;bar=at;
    if(exact||opt&&opt.exact){x=at;v=0;beside=0;exact=false;moving=false;tell(now);return x}
    if(dt<.002){then-=dt*1000;return x}  // painted twice in one frame, or on a screen that is faster than that
    if(dt>.25)dt=1/60;                   // after a pause, start gently
    dt=Math.min(dt,.1);
    const w=2/(weight[mode]||weight.notch),k=w*dt,e=1/(1+k+.48*k*k+.235*k*k*k);
    const target=want(),was=v,gap=x-target,carry=(v+w*gap)*dt;
    v=(v-w*carry)*e;
    let next=target+(gap+carry)*e;
    if((target-x>0)===(next>target)){next=target;v=0}
    const most=window.Cue&&Cue.most?Cue.most(x,target,now):Infinity,way=Math.sign(target-x),going=was*way;
    if(most<Infinity){
      const top=going>most?most+(going-most)*Math.exp(-dt/DOWN):Math.min(most,Math.max(0,going)+most*dt/UP);
      if((next-x)*way>top*dt){next=x+way*top*dt;v=way*top}
    }
    x=next;
    moving=Math.abs(x-target)>1.5e-4||Math.abs(v)>2e-3;
    if(!moving){x=target;v=0}
    tell(now);
    return x;
  }
  return {
    at,phase,follow,runway:RUNWAY,
    snap:()=>{exact=true},
    busy:()=>moving,
    want,
    // the hand takes hold of the story where it is, or a little farther on; and the bar is where the story is again
    take:(on=0)=>{beside=x+on-bar},
    level:at=>{beside=0;bar=at},
    // the story is put somewhere else under a hand that scrolls: the bar stays with the hand
    put:at=>{x=at;v=0;beside=at-bar},
    // for the trigger points and for checks: where the journey is, how fast, how far behind the bar it runs (seconds), and the scroll bar
    state:()=>({x,v,mode,moving,bar,lag:weight[mode]||weight.notch})
  };
})();
