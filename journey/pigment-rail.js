/* The scroll bar. On a Mac and on a phone it lies over the page while somebody scrolls, and goes. Windows and most of Linux
   stand a gray strip beside the page instead, and next to a painting that is a bar of dirt down one edge of the frame. So where the
   system's bar takes room, the page draws its own, the Mac way: a thumb over the picture while somebody scrolls or comes near the
   right edge, gone a second later. It can be dragged, and a click beside it goes there. The keyboard and the wheel are the browser's own.

   The head decides (html.ownbar: hooks/first.py) before anything is shown, so nothing jumps. Everywhere else this file does nothing.
   In the journey the thumb stands where the story is (Glide.follow), not where a fast hand has got to, and the scroll position is taken from the
   frame that has already read it: a second reading would make the browser lay the page out twice. */
(()=>{
  const root=document.documentElement;if(!root.classList.contains('ownbar'))return;
  const rail=document.createElement('div'),thumb=document.createElement('i');rail.id='ownRail';rail.setAttribute('aria-hidden','true');rail.append(thumb);document.body.append(rail);
  const PAD=4,LEAST=46,STAY=1000;
  let W=0,H=0,far=0,size=0,room=1,last=0,on=false,timer=0,held=null,over=false;
  const at=y=>{last=y;if(on)thumb.style.transform='translate3d(0,'+(PAD+room*Math.max(0,Math.min(1,far>0?y/far:0))).toFixed(1)+'px,0)'};
  function measure(){
    W=innerWidth;H=innerHeight;const all=root.scrollHeight;far=all-H;
    size=Math.max(LEAST,Math.round(H*H/Math.max(all,1)));room=Math.max(1,H-2*PAD-size);thumb.style.height=size+'px';
    if(far<4)hide();else at(scrollY);
  }
  function hide(){if(held!=null||over)return;on=false;rail.classList.remove('on')}
  function show(){
    if(far<4||root.classList.contains('watching'))return;
    if(!on){on=true;rail.classList.add('on');at(last)}
    clearTimeout(timer);timer=setTimeout(hide,STAY);
  }
  const quiet={passive:true,capture:true};
  addEventListener('wheel',e=>{if(!e.ctrlKey)show()},quiet);
  addEventListener('keydown',e=>{if(/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key))show()},quiet);
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&W-e.clientX<22)show()},quiet);
  addEventListener('scroll',()=>{if(root.dataset.mode!=='home')at(scrollY)},{passive:true});
  if(window.Glide){const follow=Glide.follow;Glide.follow=(bar,how)=>{const x=follow(bar,how);at((held==null?x:bar)*far/9);return x}}
  addEventListener('resize',measure,{passive:true});
  new ResizeObserver(measure).observe(document.body);
  rail.addEventListener('pointerenter',()=>{over=true});
  rail.addEventListener('pointerleave',()=>{over=false;if(on)show()});
  const drag=e=>{if(held!=null)scrollTo({top:Math.max(0,Math.min(1,(e.clientY-held-PAD)/room))*far,behavior:'instant'})};
  rail.addEventListener('pointerdown',e=>{
    if(e.button)return;e.preventDefault();if(window.Cue&&Cue.stop)Cue.stop();
    const b=thumb.getBoundingClientRect();held=e.clientY>=b.top&&e.clientY<=b.bottom?e.clientY-b.top:size/2;
    try{rail.setPointerCapture(e.pointerId)}catch(_){}
    rail.classList.add('dragged');drag(e);
  });
  rail.addEventListener('pointermove',drag);
  const drop=()=>{if(held==null)return;held=null;rail.classList.remove('dragged');show()};
  rail.addEventListener('pointerup',drop);rail.addEventListener('pointercancel',drop);
  measure();
})();
