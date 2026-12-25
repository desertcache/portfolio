const Lights=(()=>{
 const get=id=>document.getElementById(id);
 const G=get("glow"),M=get("motif"),F=get("crossing"),R=get("ribbons");
 const ctx=el=>el.getContext("2d"), PI=Math.PI,T=2*PI;
 const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t));
 let W,H,ratio,now=0,stage='home',start=0,run=0,still=false,af,last=0,pointer=[.7,.45],mouse=[.7,.45],leaf=null,cloudType=0;
 const ridge=[[380,395],[399,349],[417,319],[434,308],[449,312],[482,286],[509,283],[524,272],[544,275],[550,267],[570,252],[579,256],[586,276],[594,302],[619,296],[644,284],[662,272],[671,272],[685,263],[704,234],[717,220],[739,209],[755,192],[766,186],[784,192],[795,201],[809,207],[824,207],[837,222],[869,253],[887,252],[914,242],[931,245],[963,253],[979,266],[1015,279],[1034,292],[1062,325],[1100,325],[1111,337],[1151,396]];
 let seed=1483;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const stars=Array.from({length:252},()=>[random(),random(),random(),random()]);
 const particles=Array.from({length:3850},(_,i)=>[i*2.399963,1-i/1925,random(),random()]);
 const field=new Map(),positions=new Float32Array(particles.length*3);
 let cloudInitialized=false,switched=-10;
 function colorDot(g,x,y,size,tint='#ffc274',alpha=1){
    if(!field.has(tint)){
      const spr=document.createElement('canvas');spr.width=spr.height=80;
      const c=ctx(spr),grad=c.createRadialGradient(40,40,0,40,40,40);
      grad.addColorStop(0,'#fffbe8');grad.addColorStop(.07,tint);grad.addColorStop(.17,tint+'9a');grad.addColorStop(.46,tint+'36');grad.addColorStop(1,tint+'00');
      c.fillStyle=grad;c.fillRect(0,0,80,80);field.set(tint,spr);
    }
    g.globalAlpha=clamp(alpha);g.drawImage(field.get(tint),x-size,y-size,size*2,size*2);g.globalAlpha=1;
 }
 function layer(c,width,height,cap=2){
   const d=Math.min(cap,devicePixelRatio||1,Math.sqrt(3600000/Math.max(1,width*height)));
   const x=Math.max(1,Math.round(width*d)),y=Math.max(1,Math.round(height*d));
   if(c.width!==x||c.height!==y){c.width=x;c.height=y}
   c._w=width;c._h=height;
   const a=ctx(c);a.setTransform(d,0,0,d,0,0);return a;
 }
 function clear(c){ctx(c).clearRect(0,0,c._w||c.width,c._h||c.height)}
 function fire(g,x,y,r,tint,alpha){
   g.save();g.globalCompositeOperation="lighter";
   colorDot(g,x,y,r,tint,alpha);colorDot(g,x,y,r*.32,'#fff4d6',alpha);g.restore()
 }
 function drawline(g,pts,color,opacity=1,lw=1){
   g.save();g.beginPath();for(const p of pts)g.lineTo(p[0],p[1]);g.globalAlpha=clamp(opacity);g.strokeStyle=color;g.lineCap='round';g.lineJoin='round';g.lineWidth=lw;g.stroke();g.restore();
 }
 function comet(g,pts,t,tint,amp=1,size=21){
   if(t<=0||t>=1||pts.length<2)return;
   const i=clamp(t)*(pts.length-1),j=i|0,q=pts[j],n=pts[j+1]||q;
   const tip=q.map((v,k)=>v+(n[k]-v)*(i-j));
   const strength=clamp((1-t)*8)*amp;
   g.save();g.globalCompositeOperation='lighter';
   for(let k=0;k<10&&j-k>=0;k++){
     drawline(g,[pts[j-k],k?pts[j-k+1]:tip],tint,strength*(10-k)*.081,1.6);
   }
   fire(g,tip[0],tip[1],size,tint,strength);g.restore()
 }
 const hero=()=>{
   const g=ctx(G),w=G._w,h=G._h;clear(G);
   const hour=document.documentElement.dataset.sky,night=hour==='night',light=hour==='morning'||hour==='golden',storm=hour==='monsoon';
   const small=matchMedia("(max-width:760px) and (orientation:portrait)").matches;
   const scale=Math.max(w/1200,h/600),ax=(w-1200*scale)*(small?.66:.55),ay=(h-600*scale)*.5;
   const render=document.documentElement.classList.contains('terrainReady')&&!document.documentElement.classList.contains('pastel');
   const painted=render&&document.documentElement.classList.contains('skyReady');
   const pts=ridge.map(([x,y])=>[x*scale+ax,y*scale+ay]);
   const tint=night?'#bed5fc':storm?'#d2f9f4':'#ffbe70';
   const dt=still?5:now;
   const amount=still?1:dt<3?dt/3.00:((dt-3)%18-14)/4;
   if(!render){drawline(g,pts,tint,light?.48:.4,Math.max(1,scale*.81));comet(g,pts,amount,tint,1,Math.min(32,w*.045))}
   if(!render&&amount>.50&&amount<.87){
     const k=(amount-.5)/.37,[x,y]=pts[23];
     const tx=(small?.79:.75)*w,ty=(small?.23:.205)*h;
     fire(g,x+(tx-x)*ease(k),y+(ty-y)*Math.sin(PI*k/2),13,tint,Math.sin(k*PI)*.53)
   }
   g.save();g.globalCompositeOperation='lighter';
   for(const [x,y,z,b] of stars){
     if(storm){
       const u=(x*w+dt*(56+z*45))%(w+18),v=(y*h+dt*(430+z*210))%(h+18)-9;
       drawline(g,[[u,v],[u+2,v+7*z]],tint,.1+z*.21,.7);
     }else if(y<(render?.76:.45)&&!light){
       if(painted)continue;
       colorDot(g,x*w,y*.58*h,(1+(render?2.4:3.9)*z)*Math.max(.75,w/1450),render?'#c1ccff':tint,Math.max(.09,(render?.33:.59)+.27*Math.sin(dt*1.6+1000*b)));
     }else if(z>.37&&!render){
       const u=(x*w+dt*(1.45+b*4))%w,v=(.66+y*.13)*h;
       colorDot(g,u,v+Math.sin(dt*.72+100*x)*3,2.8+z*3,tint,.41+.22*Math.sin(dt*1.4+30*b));
     }
   }
   if(storm&&!still){const t=dt%15,a=Math.exp(-Math.pow((t-5.8)/.48,2));colorDot(g,w*.795,h*.22,w*.32,'#b2cbf7',a*.39)}
   if(!light&&!storm&&!still){const t=(dt+3)%23/1.85;if(t<1){let x=w*(.92-.26*t),y=h*(.028+.207*t);const grad=g.createLinearGradient(x,y,x+70,y-24);grad.addColorStop(0,'#fddbb1');grad.addColorStop(1,'#fad5ff00');drawline(g,[[x,y],[x+70,y-24]],grad,Math.sin(t*PI)*.75,1.1);fire(g,x,y,9,tint,Math.sin(t*PI)*.73)}}
   g.restore();
   const bird=document.querySelector('.roadrunner');
   const hold=bird.matches(':hover,:focus-visible');
   if(!hold){
     const w0=bird.offsetWidth||90,t=(dt+1.6)%34;
     const a=ease((t-1.2)/2.9),b=ease((t-18)/2.9),dir=(t>=17.7&&t<=27)?-1:1;
     const dist=(a-b)*Math.min(w*.084,140);
     bird.style.translate=(dist-(small?w*.07:0))+"px 0px";
     const moving=(a>0&&a<1)||(b>0&&b<1);
     bird.style.setProperty('--frame',still?6:moving?Math.floor(dist/(w0*.42)*6)%6:(t%4.7<.22?7:6));
     bird.querySelector('svg').style.transform="scaleX("+dir+")";
   }
 };
 function currents(g,w,h,x0,x1,mid,amp){
   const tick=still?10:now,phase=still?1:ease(tick/1.75);
   const palette=['#ffb375','#ffdb98','#f8ad8d','#ffdaaa','#d89fde','#fd997f'];
   for(let j=0;j<6;j++){
     const y=(j/5-.5)*amp,col=palette[j];
     for(let span=-6;span<=6;span++){
       const pts=[];
       for(let i=0;i<=70;i++){
         const f=i/70,a=Math.sin(f*PI);
         const wave=Math.sin(f*7+j*.7+span*.19+tick*.29)*.055;
         const bend=(mouse[1]-.5)*Math.sin(f*PI)*.17;
         pts.push([x0+f*(x1-x0),mid+(1-ease(f))*y+amp*(a*(wave+span*.015)+bend)]);
       }
       if(!span){
         drawline(g,pts,col,.8,1.16);colorDot(g,pts[0][0],pts[0][1],14,col,.93);
         const t=(tick-.12*j)%5/2.08;if(!still&&t>=0&&t<1)comet(g,pts,t,col,1,21);
       }else drawline(g,pts,col,.18*phase,.74);
     }
   }
   g.save();
   for(let j=0;j<6;j++){
     const v=(tick*.145+j/6)%1;g.strokeStyle='#ffdbad';g.lineWidth=.95;g.globalAlpha=(1-v)*.54*phase;
     g.beginPath();g.arc(x1,mid,(5+v*v*Math.min(w*.144,105))*phase,0,T);g.stroke();
   }
   g.restore();fire(g,x1,mid,27+7*Math.cos(tick*2),'#ffc28c',.90);
 }
 function pulse(g,small){
   const y=small?.438*H:.84*H,x=small?.12*W:.562*W,len=small?.76*W:.41*W;
   const beat=[[0,0],[.08,0],[.112,-.035],[.15,0],[.23,0],[.26,.04],[.29,-.22],[.32,.112],[.351,0],[.43,0],[.49,-.059],[.55,0],[.67,0],[.72,-.03],[.75,0],[.84,0],[.86,.04],[.88,-.18],[.906,.095],[.93,0],[1,0]];
   const pts=beat.map(([a,b])=>[x+a*len,y+Math.min(len,small?139:305)*b]);
   drawline(g,pts,'#ffca88',.77,1.3);if(!still)comet(g,pts,(now%5.6)/2.3,'#ffd188',.88,22);
 }
 function circle(g){
    if(!leaf||get("shelter").dataset.page!=='0'||!leaf.offsetWidth)return;
    const r=leaf.offsetWidth,v=leaf.getBoundingClientRect(),midX=v.x+v.width*.5,midY=v.y+v.height*.5+(getComputedStyle(M).position==='absolute'?scrollY:0);
    const path=[],angle=new DOMMatrix(getComputedStyle(leaf).transform).b;
    for(let i=0;i<=116;i++){
      const a=i*.059+2.8,x=Math.cos(a)*r*.461,y=Math.sin(a)*r*.134-r*.10;
      path.push([midX+x*.996-y*angle,midY+y*.996+x*angle]);
    }
    const t=ease((now-.27)/1.37);
    drawline(g,path.slice(0,Math.ceil(t*117)),'#b63518',.91,2);comet(g,path,t,'#ff7948',.82)
 }
 // The same particles travel between the five sculptures in object space.
 function cloud(g,s){
   const x=s?W*.52:W*.741,y=s?H*.207:H*.5;
   const r=s?Math.min(W*.27,H*.142):Math.min(W*.19,H*.326);
   const time=still?2:now,Tilt=(mouse[1]-.5)*.82-.24,ca=Math.cos(Tilt),sa=Math.sin(Tilt);
   const a=time*.142+(mouse[0]-.6)*1.3,c=Math.cos(a),d=Math.sin(a);
   for(const [xx,yy,z,b] of stars){
     colorDot(g,xx*W,yy*H,z*3.5+1,'#c9c8ff',.36+.18*Math.sin(time+b*213));
   }
   g.save();g.globalCompositeOperation="lighter";
   const palette=['#ffd999','#ee9b78','#b8c2ff','#ed92b7','#e3b2ff'];
   for(let i=0;i<particles.length;i++){
     const [v,b,p,q]=particles[i];let u,vv,z;
     const azi=v+time*.14,l=Math.sqrt(1-b*b);
     if(cloudType===1){
        const rad=.26+.89*p,ang=v+.26*time+q*.03;u=rad*Math.cos(ang);vv=.07*(p-.5)+.08*Math.sin(ang*2);z=rad*Math.sin(ang);
        if(i%5===0){u=.3*l*Math.cos(azi);vv=.3*b;z=.3*l*Math.sin(azi)}
     }else if(cloudType===2){
        const row=i%39,col=Math.floor(i/39);u=(col-49)/55;z=(row-19)/22;vv=.29*Math.sin(u*5+z*3+time)*Math.cos(z*2.3+time*.5);
     }else if(cloudType===3){
        const ang=(i/particles.length)*T*3+time*.08,k=2*ang/3,rad=(.68+.26*Math.cos(k))+(p-.5)*.16;
        u=rad*Math.cos(ang);vv=rad*Math.sin(ang);z=.45*Math.sin(k)+(q-.5)*.19;
     }else if(cloudType===4){
        const rad=Math.sqrt(p),ang=v+time*.08;
        u=Math.cos(ang)*rad;z=Math.sin(ang)*rad;
        vv=.32-.67*Math.exp(-5*(u*u+2*z*z))+.13*Math.cos(u*10+z*7)*Math.sin(ang*2+time*.36)+q*.024;
     }else{
        const rad=.78+.062*Math.sin(azi*3+b*7-time)*Math.cos(b*6+time*.34)+.024*p;
        u=l*Math.cos(azi)*rad;vv=b*rad;z=l*Math.sin(azi)*rad;
        if(i%7===0){u=1.18*Math.cos(azi);vv=.03*(q-.5)+u*.35;z=.94*Math.sin(azi)}
     }
     const index=i*3;
     const warp=still||!cloudInitialized?1:Math.max(.01,.21*ease((time-switched-p*.135)*4.8));
     u=positions[index]+=(u-positions[index])*warp;
     vv=positions[index+1]+=(vv-positions[index+1])*warp;
     z=positions[index+2]+=(z-positions[index+2])*warp;
     const rx=u*c+z*d,rz=z*c-u*d,ry=vv*ca-rz*sa,depth=rz*ca+vv*sa;
     const size=clamp(.55+depth*.43),gain=1/(1-depth*.245);
     const px=x+rx*r*gain,py=y+ry*r*gain;
     g.globalAlpha=(.15+.65*size)*(.64+q*.36);g.fillStyle=palette[Math.floor(p*5)];
     const rad=(.54+size*1.36)*Math.min(1.56,r/166+.38);
     if(i%53===0)colorDot(g,px,py,rad*4,g.fillStyle,.36);
     else g.fillRect(px,py,rad,rad);
   }g.restore();cloudInitialized=true;
 }
 function update(ms){
   const speed=stage==='lab'?30:stage==='home'?30:stage==='shelter'?32:28;
   if(still||ms-last>1000/speed-2){
     now=still?9:(ms-start)/1000;last=ms;
     mouse[0]+=(pointer[0]-mouse[0])*.1;mouse[1]+=(pointer[1]-mouse[1])*.1;
     if(stage==='home')hero();
     else if(stage==='work'){
       const g=ctx(R);clear(R);currents(g,R._w,R._h,R._w*.1,R._w*.864,R._h*.485,R._h*.67)
     }else{
       const g=ctx(M),small=W<=760&&H>W*.88;clear(M);
       if(stage==='story')pulse(g,small);
       if(stage==='shelter')circle(g);
       if(stage==='copilot')currents(g,W,H,small?W*.14:W*.58,small?W*.86:W*.88,small?H*.257:H*.5,H*(small?.24:.484));
       if(stage==='lab')cloud(g,small);
     }
   }
   if(!still&&!document.hidden&&['home','work','copilot','lab','story','shelter'].includes(stage))af=requestAnimationFrame(update)
 }
 function measure(){
   W=innerWidth;H=innerHeight;ratio=devicePixelRatio;
   layer(M,W,H,1.6);layer(F,W,H,1.5);
   if(stage==='work')layer(R,R.clientWidth,R.clientHeight);
   if(stage==='home')layer(G,G.offsetWidth,G.offsetHeight,1.35);
   leaf=document.querySelector('.leaf');
 }
 function set(name,reduce){
   if(name==='lab'&&stage!=='lab'){cloudType=0;cloudInitialized=false;switched=-10}
   cancelAnimationFrame(af);stage=name;start=performance.now();still=reduce;last=-1000;
   measure();clear(M);update(start);
 }
 function jump(t,kind){
   const f=ctx(F);clear(F);
   const ship=kind==='ship',centerX=W*(ship?.75-.25*ease(t):.50),centerY=H*(ship?.19+.31*ease(t):.5);
   const a=clamp(t*3.2)*clamp((1-t)*3.1);f.globalAlpha=a;f.fillStyle='#0c0b1a';f.fillRect(0,0,W,H);
   f.globalCompositeOperation='lighter';
   for(const [x,y,z,q] of stars){
     const depth=y+.17-.82*t;if(depth<.055)continue;
     const r=H*.20/depth,theta=x*T+(ship?0:t*.46),dx=r*Math.cos(theta),dy=r*Math.sin(theta);
     const px=centerX+dx,py=centerY+dy;
     drawline(f,[[px,py],[px+dx*t*.51,py+dy*t*.51]],q>.48?'#ffe1ae':'#e4dcff',a*(.28+.72*z),.5+z*1.75);
   }
   f.globalAlpha=1;f.globalCompositeOperation='source-over';
 }
 function pause(){cancelAnimationFrame(af)}
 function refresh(){if(!document.hidden)set(stage,still);else pause()}
 window.addEventListener('pointermove',e=>{pointer=[e.clientX/innerWidth,e.clientY/innerHeight]},{passive:true});
 document.addEventListener('visibilitychange',refresh);
 document.querySelectorAll('.experiments a').forEach((el,i)=>{
    const activate=()=>{if(cloudType===i)return;cloudType=i;switched=now;if(still)refresh()};
    el.addEventListener('pointerenter',activate);el.addEventListener('focus',activate);
 });
 return {set,refresh,jump,clear:()=>clear(F),pause,layer,colorDot,ridge};
})();
