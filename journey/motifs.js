/* Motifs: the layer's particle figures and its part of the score (package P4b). Round 4: opal dust in daylight.

   The contract (pigment-figures.js calls these):
     Lumen.define(key,kind,fill)   as in figures.js: a formation in unit space; kind 0 a cloud, 1 rides paths.
                                   Defining an existing key replaces it; this file keeps its own.
     Lumen.compose(p,e,st)         called on every frame after figures.js's score(p,e). Changes st and returns it, or
                                   returns null for the base score.
   Pure in p, except shimmer, wind and hover from e.now, and the film's wider swing (e.film).

   Conventions, as in work/lumen/figures.js: put(i,x,y,z,b) in unit space, or put(i,row,lane,phase,b) on paths whose
   points (CSS px, origin at the centre, y up; 4th value the lane's width) are written every frame. tint(i,c,hot,spark):
   c is the place in the picture's six colors. By day (st.pigment 1) a grain is pigment: b is how thickly it covers,
   spark makes it a large, almost white fleck, and hot is the light where it sits, -1 in shade to 1 in the sun, so a figure has sides. Outside chapter 7 this file brings its own six colors (OPAL, RIVER, BOW...).
   Figures placed on a painting live in its sheet and are set down by its own fit, so the light lands where the paint is.

   One body of dust, all day. What it is at each p:
     0            a thin ribbon of opal dust along Camelback's crest
     0 to 1       it blows off from the left, gathers into three soft bands round the fold, and pours into the river
     1 to 2       the river on the elevation profile, copper and gold; it lies down and becomes the heartbeat
     2 to 3       the pulse's last point opens the noon iris as a ring of opal, which comes apart into motes in the sun
     3 to 4       the form's cut fields lift off the paper and blow away; the kept ones stream into the tablet
     4 to 5       the eclipse's corona, in six colors, opens into the six bands of the rainbow
     5            the six bands flow down the arc, close up, and land in the pool as one white stream; a little rain
     5 to 6       the pool bursts into 379, with 379 brighter grains: copper, coral and gold
     6 to 7       the number lets go and day turns to night as it rises: pigment becomes light, then the stars
     6.55 to 7.62 chapter 7, as it was: the stars gather into the planet, and the dive (figures.js)
     8            blown sand along the ground (and, on an upright tablet, a slow dust devil far off)
     8 to 9       the sand rises and turns to snow: for a moment a whole halo, then it falls on the slope and the carve is drawn
     9            diamond dust */
(()=>{
  const L=window.Lumen;
  if(!L||!L.define)return;
  const TAU=Math.PI*2,PP=L.PP;
  const clamp=a=>Math.max(0,Math.min(1,a)),lerp=(a,b,t)=>a+(b-a)*t;
  const S=(a,b,t)=>{const f=clamp((t-a)/(b-a));return f*f*(3-2*f)};
  const gauss=r=>{let u=0;while(u===0)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(TAU*r())};
  const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
  const noise=x=>{const i=Math.floor(x),f=x-i;return lerp(hash(i),hash(i+1),f*f*(3-2*f))};

  // figures.js defines fireflies and glyph, and defines glyph again once the face has loaded. A key this file owns
  // keeps this file's figure, whoever defines it later.
  const mine=new Map(),base=L.define;
  L.define=(key,kind,fill)=>{const m=mine.get(key);return m?base(key,m[0],m[1]):base(key,kind,fill)};
  function own(key,kind,fill){mine.set(key,[kind,fill]);base(key,kind,fill)}

  /* ---------- the paintings' geometry ---------- */
  // Sheet units, from scenes.json as of 2026-12-18: the stand-in for a page without its paintings.
  const GEO={
    storm:{sheet:[2560,1600],wide:[0,107,2560,1440],tall:[865.3,260,1695,3013.3],focus:[.6613,.5831],
      threads:[[[1206.7,1101.3],[1258.4,1116.1],[1307.8,1131.7],[1351.2,1146.9],[1393.9,1162.1],[1447.6,1177.3],[1504,1193.8],[1533.3,1202.7]],[[1413.3,1109.3],[1427.5,1122.9],[1460.5,1137.3],[1478.8,1151.3],[1463.4,1165.3],[1526.5,1179.3],[1542.7,1194.5],[1533.3,1202.7]],[[1653.3,1104],[1670.4,1115.2],[1687,1127.2],[1701.1,1138.8],[1714,1150.4],[1730.8,1162],[1757,1174.6],[1773.3,1181.3]],[[1906.7,1112],[1888.6,1122.1],[1865.6,1132.8],[1846.5,1143.2],[1836.9,1153.6],[1827.4,1164],[1796.3,1175.3],[1773.3,1181.3]],[[2146.7,1109.3],[2143.2,1125.4],[2139.4,1142.5],[2139.2,1159.1],[2146.1,1175.7],[2167.1,1192.3],[2159.9,1210.3],[2146.7,1220]],[[2413.3,1120],[2374.7,1134.5],[2327.1,1150],[2288.6,1165],[2267.1,1180],[2221.1,1195],[2172,1211.3],[2146.7,1220]]],
      merges:[[[1533.3,1202.7],[1578.4,1214.9],[1645.8,1227.9],[1711.9,1240.5],[1760.7,1253.1],[1829.6,1265.7],[1858.6,1279.3],[1860,1286.7]],[[1773.3,1181.3],[1795.1,1196.6],[1793.8,1212.9],[1797.4,1228.7],[1833.1,1244.5],[1853.3,1260.3],[1860.2,1277.5],[1860,1286.7]],[[2146.7,1220],[2120.1,1229.7],[2088.5,1240],[2044.3,1250],[1980.5,1260],[1915.5,1270],[1873.8,1280.8],[1860,1286.7]]],
      main:[[1860,1286.7],[1862.3,1299.3],[1900.9,1312.7],[1944.2,1325.7],[1956.5,1338.7],[1936.9,1351.7],[1961.2,1364.4],[1972.2,1378.4]],
      pool:[1936,1381.3,107,20]},
    rim:{sheet:[2560,1600],wide:[0,80,2560,1440],tall:[1346.7,253.3,1080,1920],focus:[.6958,.5625]},
    night:{sheet:[2560,1600],wide:[0,160,2560,1440],tall:[1200,384,1275,2266.7],focus:[.8386,.7333],
      // 1:45 AM looking north from Flagstaff: Cassiopeia, Cepheus, Polaris over the Peaks, Andromeda
      stars:[[1312,540,2.3,.06],[1164,457.3,2.2,.02],[1278.7,345.3,2.2,.3],[1224,240,2.7,.25],[1336,116,3.4,.3],[2357.3,184,2,.05],[1949.3,345.3,3.2,.03],[1977.3,701.3,3.2,.3],[1869.3,937.3,2.5,.25],[1614.7,936,3.4,0],[1560,880,4,.05],[494.7,212,2.1,.02],[424,605.3,2.1,0],[469.3,1066.7,2.1,.28]],
      pool:[1866.7,864,344],sky:1010},
    peaks:{sheet:[2560,1600],wide:[0,120,2560,1440],tall:[1185,325,1012.5,1800],focus:[.6641,.4],
      carve:[[1842,793.2],[1838.2,796.1],[1833.6,800],[1827.9,804.7],[1820.6,809.8],[1811.4,815],[1800,820],[1785.3,824.7],[1767.5,829.4],[1747.8,834.2],[1727.4,839.1],[1707.7,844.4],[1690,850],[1673,856.1],[1655.5,862.6],[1638.6,869.4],[1623.6,876.3],[1611.7,883.2],[1604,890],[1600.4,896.7],[1600,903.6],[1602.6,910.4],[1608.2,917.1],[1616.7,923.7],[1628,930],[1643.9,936],[1664.8,941.8],[1688.6,947.4],[1713.2,952.9],[1736.4,958.4],[1756,964],[1773.2,969.6],[1790,975.2],[1805.4,980.8],[1818.4,986.4],[1828.3,992.1],[1834,998],[1835.1,1004.2],[1832.2,1010.6],[1826.1,1017.1],[1817.6,1023.6],[1807.3,1030],[1796,1036],[1782.8,1041.7],[1766.9,1047.3],[1749.3,1052.6],[1730.9,1057.9],[1712.8,1063],[1696,1068],[1680.1,1072.9],[1664.4,1077.6],[1648.9,1082.1],[1633.9,1086.7],[1619.5,1091.3],[1606,1096],[1592.8,1101.2],[1579.8,1107],[1567.4,1112.8],[1556.2,1118.1],[1546.9,1122.7],[1540,1126]],
      enter:[8.64,8.95]}
  };
  // scenes.json's `features` carry the same shapes in sheet units, so a repaint moves the light with it
  const memo=new Map();
  // Phones have their own paintings, whose crops may run past the wide sheet's edge: what hangs elsewhere there
  // (the carve, the planet's pool) is read from its tall entry and carried back to sheet units.
  function scene(id,small){
    const name=id+(small?'.tall':'');if(memo.has(name))return memo.get(name);
    const g=GEO[id],s=(window.Paintings&&Paintings.scenes||[]).find(x=>x.id===id),o=Object.assign({id},g);
    if(s){
      const f=s.features||{};
      o.sheet=s.sheet||g.sheet;o.focus=s.focus||g.focus;o.wide=s.wide&&s.wide.crop||g.wide;o.tall=s.tall&&s.tall.crop||g.tall;
      if(f.washes&&f.washes.merges&&f.washes.main){o.threads=f.washes.sheet;o.merges=f.washes.merges.sheet;o.main=f.washes.main.sheet}
      if(f.pools){
        // the pool the river reaches first: the one nearest the end of the stretch it is drawn along
        const end=g.main[g.main.length-1],near=f.pools.sheet.slice().sort((a,b)=>Math.hypot(a.x-end[0],a.y-end[1])-Math.hypot(b.x-end[0],b.y-end[1]))[0];
        if(near)o.pool=[near.x,near.y,near.r,near.ry];
        // and the river only as far as that pool: below it the channel leaves the frame
        if(near){let k=0;o.main.forEach(([x,y],i)=>{if(y<=near.y)k=i});o.main=o.main.slice(0,Math.max(2,k+1))}
      }
      if(f.pool&&f.pool.sheet){const q=f.pool.sheet,v=f.pool.tall,c=o.tall;o.pool=small&&v?[c[0]+v.x*c[2],c[1]+v.y*c[3],v.r*c[2]]:[q.x,q.y,q.r]}
      if(f.stars&&f.stars.mag)o.stars=f.stars.sheet.map(([x,y],i)=>{
        const n=parseInt((f.stars.color&&f.stars.color[i]||'#ffffff').slice(1),16),warm=((n>>16&255)-(n&255))/255;
        return [x,y,f.stars.mag[i],warm>.1?1:clamp(.12-warm*2),!!(f.stars.dim&&f.stars.dim[i])]});
      if(f.carve){const c=o.tall;o.carve=small&&f.carve.tall?f.carve.tall.map(([u,v])=>[c[0]+u*c[2],c[1]+v*c[3]]):f.carve.sheet}
      if(s.enter)o.enter=s.enter;if(s.line)o.line=s.line;
    }
    // the snow the glitter lies on: the slope around the carve, wherever the painter put it
    if(o.carve){const xs=o.carve.map(q=>q[0]),ys=o.carve.map(q=>q[1]);o.face=[Math.min(...xs)-240,Math.min(...ys)+10,Math.max(...xs)+350,Math.max(...ys)+200]}
    memo.set(name,o);return o;
  }
  // The painting's fit: sheet units to page px, the way paintings.js fits it (cover the screen with the crop,
  // halfway between the crop's centre and the painter's focal point). Paintings.fit when it knows the scene.
  function fit(sc,W,H,small){
    const c=small?sc.tall:sc.wide,k=Math.max(W/c[2],H/c[3]);
    let f=window.Paintings&&Paintings.fit?Paintings.fit(sc.id,W,H,!!small):null;
    if(!f){
      const vw=W/(c[2]*k),vh=H/(c[3]*k),fx=(sc.focus[0]*sc.sheet[0]-c[0])/c[2],fy=(sc.focus[1]*sc.sheet[1]-c[1])/c[3];
      f={u0:clamp((.5+fx)/2-vw/2,0,1-vw),v0:clamp((.5+fy)/2-vh/2,0,1-vh)};
    }
    return {s:k,ox:-c[0]*k-f.u0*c[2]*k,oy:-c[1]*k-f.v0*c[3]*k};
  }
  // sheet point to world units (centre origin, y up)
  const world=(f,W,H,x,y)=>[x*f.s+f.ox-W/2,H/2-(y*f.s+f.oy)];
  // a cloud in the sheet's own unit square, placed over the painting
  function onSheet(sc,e,z,extra){
    const f=fit(sc,e.W,e.H,e.small),[x,y]=world(f,e.W,e.H,sc.sheet[0]/2,sc.sheet[1]/2);
    return Object.assign({pos:[x,y,0],scl:[sc.sheet[0]*f.s/2,sc.sheet[1]*f.s/2,z],rot:[0,0,0],turb:.4},extra);
  }
  const unitX=(sc,x)=>x/sc.sheet[0]*2-1,unitY=(sc,y)=>1-y/sc.sheet[1]*2;
  // resample a polyline (world units) by arc length into n points
  function resample(pts,n){
    const cum=[0];for(let j=1;j<pts.length;j++)cum.push(cum[j-1]+Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]));
    const len=cum[cum.length-1],out=new Float32Array(n*2),at=new Float32Array(n);
    for(let i=0,j=0;i<n;i++){
      const d=i/(n-1)*len;while(j<pts.length-2&&cum[j+1]<d)j++;
      const u=clamp((d-cum[j])/((cum[j+1]-cum[j])||1));
      out[i*2]=lerp(pts[j][0],pts[j+1][0],u);out[i*2+1]=lerp(pts[j][1],pts[j+1][1],u);at[i]=j+u;
    }
    return {xy:out,at,len};
  }

  /* ---------- daylight: the colors, the wind ---------- */
  const OPAL=['#2fa9ad','#8fd3bd','#f3b93f','#f58f55','#ee6a55','#e8557c'],      // turquoise round to rose, never violet
    RIVER=['#a3472a','#c9673f','#e3843f','#f1b440','#f8d58a','#fff4df'],          // copper to gold to snow
    GOLD=['#e39a3a','#f3b93f','#f7cf72','#f5a35c','#8fd3bd','#fff4df'],            // noon's motes
    FIELDS=['#2fa9ad','#57c4c0','#8fd3bd','#f3b93f','#e08a3c','#b8643a'],          // what was kept, what was cut
    BOW=['#e0523f','#f2863c','#f5c044','#62bd84','#2fa9ad','#3f86bf'],             // red outside, blue inside
    COPPER=['#a3472a','#c65a32','#e2683f','#ef7d4c','#f3a03f','#f6c65b'],
    SAND=['#9c4326','#bd5a35','#d97a4a','#eb9f68','#f4c891','#fdebcf'],
    SNOW=['#5fa3bf','#9fcbdb','#d3eaef','#fffdf8','#fbe3b4','#f6b95f'];
  // Six colors part of the way to six others, as the hex strings the engine takes.
  const blends=new Map();
  function toward(a,b,t){
    t=Math.round(clamp(t)*24)/24;if(t<=0)return a;if(t>=1)return b;
    const key=a.join()+b.join()+t;let out=blends.get(key);
    if(!out){
      out=a.map((c,i)=>{const x=parseInt(c.slice(1),16),y=parseInt(b[i].slice(1),16);
        return '#'+[16,8,0].map(s=>Math.round(lerp(x>>s&255,y>>s&255,t)).toString(16).padStart(2,'0')).join('')});
      if(blends.size>400)blends.clear();
      blends.set(key,out);
    }
    return out;
  }
  // The engine reads the air's travel as time times speed, so a change of speed would throw every grain across the
  // picture. Keep the distance travelled here and hand over the speed that gives it.
  let airAt=0,airRun=0,gap=0;
  function air(e,speed){
    gap=e.now-airAt;airAt=e.now;airRun+=Math.min(.1,Math.max(0,gap))*speed;
    return airRun/Math.max(1,e.now);
  }
  // One part of the score hands over to the next with its own settings. These ease across the seam in about a third of a
  // second, so nothing in the air jumps. Standing still (no clock) or after a pause they are simply set.
  const eased={};
  function ease(key,to){
    const was=eased[key];
    return eased[key]=was==null||gap<=0||gap>.5?to:was+(to-was)*(1-Math.exp(-gap/.13));
  }
  /* Round 6: grains at rest keep off the words and off the paper: the last pass is handed up to six boxes that no grain shows in; a flight may cross
     them, since the words are gone by then. Where the words (and in 3 and 4 the papers and the dog) stand while a chapter rests is read from the layout
     alone, for all nine at once and before anybody scrolls: whoever stops a little early or late, or never stops, finds it done.
     Leaving 3, the grains find their lines on the form while they are still hidden, and are then uncovered line by line from the top, all but the
     dog's face, ear and paw: every field, one after another. */
  const clearings=new Map(),settled={key:'',at:0},lines=new Float32Array(24);
  const around=list=>list.reduce((a,b)=>!b?a:a?[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]:b,null);
  const share=(b,pad,e)=>b&&[(b[0]-pad)/e.W,(b[1]-pad)/e.H,(b[2]+pad)/e.W,(b[3]+pad)/e.H];
  const boxed=list=>{const flat=new Float32Array(24).fill(-9);list.filter(Boolean).slice(0,6).forEach((b,i)=>flat.set(b,i*4));return flat};
  function clear(e){
    const pinned=document.getElementById('pinned'),still=document.querySelector('.stillLife'),b=box(e),out=[];if(!pinned||!pinned.offsetHeight)return null;
    // offsets don't count the transforms that carry a thing in and out
    const stands=el=>{if(!el||el.offsetWidth<8||el.offsetHeight<8)return null;let x=0,y=0;for(let o=el;o&&o!==pinned&&o!==document.body;o=o.offsetParent){x+=o.offsetLeft;y+=o.offsetTop}return [x,y,x+el.offsetWidth,y+el.offsetHeight]};
    document.querySelectorAll('#pinned .beat').forEach((beat,i)=>{
      const n=i+1,words=share(around([...beat.querySelectorAll(':is(.words,.legend) :is(h2,p,a,dt,dd,li)')].map(stands)),10,e),list=[words];let head=null;
      if(words&&!e.small&&n>1&&n<5){words[0]=words[1]=-.1;words[3]=1.1}      // on paper the words' whole side stays clean: the motes belong to the light
      if((n===3||n===4)&&words&&b&&still){
        // the papers, the pencil and the tablet, turned as they lie: in heights of the form, from its own corner
        const [l,t,r,q]=n<4?[-.274,-.15,.737,1.041]:[-.29,-.022,.772,1.277];
        list.push(share([b.x+l*b.h,b.y+t*b.h,b.x+r*b.h,b.y+q*b.h],6,e));
        const d=stands(document.querySelector('.desk-dog '+(n<4?'.up':'.down'))),dx=b.x-still.offsetLeft,dy=b.y-still.offsetTop;
        if(d){
          const w=share([d[0]+dx,d[1]+dy,d[2]+dx,d[3]+dy],0,e),part=([l,t,r,q])=>[w[0]+(w[2]-w[0])*l,w[1]+(w[3]-w[1])*t,w[0]+(w[2]-w[0])*r,w[1]+(w[3]-w[1])*q];
          list.push(w);if(n<4){list.push(part([.40,.225,.60,.345]),part([.185,.245,.44,.41]));head=part([.405,.30,1,.655])}      // its ear and its paw; its face is what its own box closes to
        }
      }
      out[n]=words?Object.assign(boxed(list),{head}):null;
    });
    return out;
  }
  // The opening is the one chapter everybody begins at, and its words are set another way: they are measured where they stand.
  function clearHome(e){
    const words=around([...document.querySelectorAll('#home h1,#home .opening p')].map(el=>{const r=el.getBoundingClientRect();return r.width<8||r.height<8||r.bottom<0?null:[r.left,r.top,r.right,r.bottom]})),list=[share(words,10,e)];
    const sun=window.Sky&&Sky.disc&&Sky.disc();if(sun){const [x,y,r]=sun,q=r*.74;list.push(share([x-q,y-q,x+q,y+q],0,e))}      // nothing speckles the drawn sun
    if(!e.small){const u=e.H/1000,x=1421/1600*e.W;list.push([(x-62*u)/e.W,.675,(x+62*u)/e.W,.99])}      // the tall saguaro stands in front of the ridge and its dust (plants.json)
    return boxed(list);
  }
  const roomFor=e=>{
    const on=document.documentElement,key=e.W+'x'+e.H+(on.classList.contains('watching')?' film':'');
    if(!clearings.has(key)){const all=on.dataset.mode==='home'&&clear(e);if(!all)return null;clearings.set(key,all)}
    return [key,clearings.get(key)];
  };
  function clearing(e,p){
    const n=Math.round(p),off=Math.abs(p-n),reading=n===3&&p>3;
    if(off>(reading?.27:.17))return null;
    const [key,all]=roomFor(e)||[];if(!all)return null;
    if(!n&&!all[0]){
      if(off>.004){settled.key='';return null}
      if(settled.key!==key){settled.key=key;settled.at=e.now;return null}
      if(e.now-settled.at<.35)return null;
      all[0]=clearHome(e);
    }
    const boxes=all[n];if(!boxes)return null;
    if(!reading||!boxes.head)return {boxes,much:1-S(.03,.16,off)};
    lines.set(boxes);lines[5]=lerp(boxes[5],boxes[7]+.06,clamp((p-3.075)/.125));
    const u=S(3.02,3.08,p);for(let i=0;i<4;i++)lines[8+i]=lerp(boxes[8+i],boxes.head[i],u);
    // and while they cross to the paper, nothing shows on the wood beside it either
    lines[20]=lerp(1.15,boxes[6],S(3.005,3.03,p)-S(3.1,3.13,p));lines[21]=-.1;lines[22]=1.2;lines[23]=boxes[11];
    return {boxes:lines,much:1-S(3.2,3.27,p)};
  }
  /* A picture by day. q is how much of a flight this moment is (0 at rest, 1 in the middle); o is what differs. In the film
     the same flight swings wider. */
  function byDay(st,e,q,o){
    Object.assign(st,made(e.at||0),{fold:[e.H*.40*Math.min(1,e.W/e.H*.9),.85],sun:sunAt(e.at||0)});
    const {W,H}=e,u=Math.max(.55,Math.min(1.5,Math.min(H,W*.8)/900)),far=1+.6*(e.film||0),calm=o.calm==null?.5:o.calm;
    const blow=o.blow||{};
    Object.assign(st,{pigment:1,dense:1,haze:.8,bright:1,alpha:1,bloom:.5,exposure:1.1,body:.3,hot:1,warp:0,guard:0,
      size:2.6*u,sizeVar:.85,fill:null,limit:0,behind:0,streak:null,dust:.9,spread:.9,
      swirl:H*.06*far*Math.min(1,W/H*.9),trail:.9,gust:[H*.22*far*Math.min(1,W/H*.9),H*.42,o.turn||0,0],front:null,
      pal:OPAL,opal:[.55,H*.9,.05,1]},o);
    delete st.calm;delete st.turn;delete st.blow;
    if(e.small)st.bright*=1.7;        // a phone has a third of the grains, and they are small
    st.breeze={amount:lerp(calm,1,q)*(blow.much==null?1:blow.much),speed:air(e,lerp(blow.slow||45,blow.fast||150,q)*u*(1+.5*(e.film||0))),
      dir:blow.dir==null?.2:blow.dir,scale:H*.55,size:(blow.size||2.5)*u,streak:lerp(blow.streak==null?.12:blow.streak,.4,q),swirl:blow.swirl==null?.65:blow.swirl};
    st.breeze.amount/=Math.max(1,st.bright/(e.small?1.7:1));       // a flight is brighter; the loose air round it is not
    for(const k of ['amount','dir','size','streak','swirl'])st.breeze[k]=ease('air '+k,st.breeze[k]);
    for(const k of ['size','haze','dense','guard'])st[k]=ease(k,st[k]);
    const room=clearing(e,e.at||0);if(room)st.hushAt=room.boxes;st.hush=ease('hush',room?room.much:0);
    st.opal=[ease('opal',st.opal?st.opal[0]:0),...(st.opal||[0,H*.9,.05,1]).slice(1)];
    return st;
  }
  const flight=m=>Math.sin(Math.PI*clamp(m));
  /* What the grains are made of, by where the journey is: [p, sand and snow in the body, how far its sand takes the color of sand,
     sand and snow in the loose air]. The rest is opal dust. The land climbs from desert to snow, and so do they: sand off Camelback,
     opal in the ring, sand into the river; sand and gold through the noon; water in the storm; then copper sand and the first
     snow together; stars; another desert; and its sand rises, pales, and falls as snow on the mountain. Where a figure's own
     colors say something (the bands, the fields, the number at rest), the body keeps them. */
  const MADE=[[0,.35,0,.4,.35,0],[.08,.9,0,.9,.75,0],[.26,.72,0,.85,.6,0],[.38,.35,0,.7,.4,0],[.47,.12,0,.6,.3,0],[.62,.7,0,.8,.65,0],[.86,.6,0,.5,.5,0],[1,.2,0,.2,.25,0],
    [1.2,.6,0,.5,.6,0],[1.5,.3,0,.3,.3,0],[2.15,.1,0,.2,.2,0],[2.38,.1,0,.5,.3,0],[2.6,.55,0,.8,.7,0],[2.85,.2,0,.6,.35,0],[3,0,0,0,.15,0],
    [3.22,0,0,0,.2,0],[3.45,.3,0,.6,.75,0],[3.7,0,0,0,.35,0],[4,0,0,0,.15,0],[4.34,0,0,0,.1,0],[4.5,.25,0,.3,0,0],[4.8,0,0,0,0,0],
    [5.2,0,0,0,0,0],[5.42,.45,0,.5,.45,.1],[5.62,.55,.28,.7,.3,.5],[5.84,.5,.16,.4,.1,.75],[5.98,.2,.03,.2,.04,.9],[6.17,.2,.04,.2,.04,.9],
    [6.34,.5,.38,.6,.28,.66],[6.5,.22,.66,.6,.1,.86],[6.6,0,1,.5,0,1],
    [7.9,1,0,.6,1,0],[8.16,.95,0,.6,.95,0],[8.30,.82,.05,.6,.8,.12],[8.37,.62,.22,.6,.55,.35],[8.46,.16,.7,.7,.15,.78],[8.54,0,.9,.6,0,.95],[8.66,0,1,.6,0,1],[9,0,1,.6,0,1]];
  // Where each picture's sun stands, for the light on the folds, and how deep their shade and how bright their lit side: [p,
  // right, up, shade, glow]. On a pale sky the shade carries the shape; against the storm the grains are light, like stars.
  const SUNS=[[0,.42,.5,.45,.75],[.5,.42,.5,.5,.75],[.64,.42,.5,.9,.8],[1.1,.42,.5,.95,.8],[1.6,-.5,.6,.95,.8],[2.4,-.5,.6,.8,.6],[4.1,-.5,.6,.8,.6],[4.42,.2,.55,.2,.9],[5.2,.2,.55,.2,.9],[5.6,.75,.35,.85,.9],
    [6.2,.75,.35,.8,.95],[6.6,.75,.35,.5,.9],[7.9,.55,.55,.9,.8],[8.5,.55,.55,.75,1],[9,.55,.55,.75,1]];
  function sunAt(p){
    let i=0;while(i<SUNS.length-2&&p>=SUNS[i+1][0])i++;
    const a=SUNS[i],b=SUNS[i+1],t=S(a[0],b[0],p),v=j=>lerp(a[j],b[j],t);return [v(1),v(2),v(3),v(4)];
  }
  function made(p){
    let i=0;while(i<MADE.length-2&&p>=MADE[i+1][0])i++;
    const a=MADE[i],b=MADE[i+1],t=S(a[0],b[0],p),v=j=>lerp(a[j],b[j],t);
    return {mat:[v(1),v(2),v(3)],airMat:[v(4),v(5)]};
  }

  /* ---------- 0: the dust on Camelback's crest ---------- */
  // Camelback's skyline in the opening, in fractions of a 1440 x 900 view, carried to any view by relief.js's own camera
  // before the fold: the slope's centre at .455 of the width (.435 in a phone's portrait), its foot at .965 of the height,
  // its scale max(W/168, H/181), its relief .493 of the height (.43).
  /* One body of dust flies as one only if grains that lie together in a shape are sent to places that lie together in the next.
     So every shape here is laid out from the same number, a grain's place: 0 to 1, spread evenly over the grains. */
  const place=i=>(i*.6180339887+.17)%1;
  // A river's own current parts neighbors again, so it runs only while the picture rests, and starts from nothing each time.
  const currents={};
  function current(key,e,rate,rest){
    const c=currents[key]||(currents[key]={run:0,at:0}),dt=Math.min(.1,Math.max(0,e.now-c.at));c.at=e.now;
    c.run=rest>0?c.run+dt*rate*rest:0;
    return c.run*rest;
  }
  const SKYLINE=[[-.03,.80],[0,.774],[.028,.772],[.052,.778],[.076,.739],[.097,.711],[.128,.708],[.149,.667],[.165,.656],[.182,.672],[.201,.756],[.229,.76],[.264,.733],[.299,.707],[.316,.711],[.361,.644],
    [.389,.609],[.424,.572],[.448,.541],[.479,.55],[.5,.57],[.535,.583],[.556,.611],[.583,.65],[.603,.687],[.628,.692],[.653,.678],[.674,.67],[.701,.68],[.719,.7],[.75,.711],[.799,.742],[.833,.767],[.875,.8],
    [.903,.831],[.934,.817],[.972,.796],[1,.802],[1.04,.82]];
  const view=()=>{const W=document.documentElement.clientWidth||innerWidth,H=Pane.small();return {W,H,small:matchMedia('(max-width:760px) and (orientation:portrait)').matches}};
  const crestAt=new Float32Array(PP*4);
  let crestKey='';
  function crest(e,out){
    const {W,H,small}=e,key=W+'x'+H;if(key===crestKey)return out;
    const zoom=Math.max(W/168,H/181)/8.5714,lift=(small?.43:.493)*H/443.7;
    let pts=SKYLINE.map(([fx,fy])=>[(small?.435:.455)*W+(fx*1440-655.2)*zoom-W/2,H/2-(.965*H-(868.5-fy*900)*lift)+H*.006]);
    pts=pts.filter(([x],i)=>Math.abs(x)<W*.62||(pts[i+1]&&Math.abs(pts[i+1][0])<W*.62)||(pts[i-1]&&Math.abs(pts[i-1][0])<W*.62));
    const res=resample(pts,PP).xy;
    for(let i=0;i<PP;i++){
      // smoothed a little: dust does not follow every notch
      let x=0,y=0,n=0;for(let j=-3;j<=3;j++){const k=Math.max(0,Math.min(PP-1,i+j));x+=res[k*2];y+=res[k*2+1];n++}
      out[i*4]=x/n;out[i*4+1]=y/n;out[i*4+2]=0;out[i*4+3]=H*.0022;
    }
    crestKey=key;return out;
  }
  // A thin ribbon: most of it lies on the rock's edge, some hangs just above, a few flecks higher. (It keeps the name the
  // base score gives its opening figure.)
  own('fireflies',1,(put,tint,{HERO,rng})=>{
    const r=rng(271);
    for(let i=0;i<HERO;i++){
      const k=r(),u=place(i),thin=.35+.65*noise(u*17);
      if(k<.5)put(i,0,gauss(r)*.9+.6,u,.03*thin);
      else if(k<.93)put(i,0,Math.abs(gauss(r))*5+.5,u,.03*thin);
      else if(k<.985)put(i,0,Math.abs(gauss(r))*14,u,.07*thin);
      else put(i,0,Math.abs(gauss(r))*24,u,.3);
      tint(i,r(),k<.5?.5-r()*.9:.2,k>.985&&r()<.3?1:0);
    }
  });
  // The fold's ring: three soft bands, warm inside and cool outside, as in a real halo.
  const BANDS=[[.86,.014,.82],[.945,.018,.42],[1.04,.024,.06]];
  // Between them and the sun, a little dust lies in long spirals, so as it all turns it seems to fall inward.
  own('ring',0,(put,tint,{HERO,rng,seeds})=>{
    const r=rng(211);
    for(let i=0;i<HERO;i++){
      // the crest wraps round into the ring: its left end at the left, over the top, and back underneath
      const a=(2*place(i)-1)*Math.PI+gauss(r)*.05;
      if(i%13===0){
        const arm=TAU/5,d=.86*Math.exp(-(((a%arm)+arm)%arm+(r()<.5?arm:0)+gauss(r)*.13)/2.1),u=clamp((d-.22)/.62);
        put(i,Math.cos(a)*d,gauss(r)*.02,Math.sin(a)*d,.05+.10*u);tint(i,clamp(.35+.5*u),0,r()<.05?1:0);continue;
      }
      const n=Math.min(2,Math.floor(seeds[i*4+1]*3)),c=BANDS[n][2],k=r(),turn=a*4+n*TAU/3,f=r()*TAU;
      const cord=.026*(k<.8?1:k<.95?1.9:4.5)*(k<.8?1:Math.abs(gauss(r))),wind=.062;
      const out=Math.cos(turn)*wind+Math.cos(f)*cord,deep=Math.sin(turn)*wind*1.5+Math.sin(f)*cord,d=.95+out;
      put(i,Math.cos(a)*d,deep,Math.sin(a)*d,k<.8?.15:k<.95?.08:.14);
      tint(i,clamp(c+gauss(r)*.06),Math.max(-.95,Math.min(.95,-.72*Math.cos(f)-.28*Math.cos(turn)+.12)),k>.95&&r()<.2?1:0);
    }
  });

  // The river: figures.js's own, laid out by place, so the ring unrolls into it.
  own('line',1,(put,tint,{HERO,rng})=>{
    const r=rng(223);
    for(let i=0;i<HERO;i++){
      const k=r(),u=place(i);
      if(k<.56){const y=gauss(r)*.5;put(i,0,y,u,.24);tint(i,.1+.22*r(),Math.max(-.9,Math.min(.9,.15+y*1.3)),0)}
      else if(k<.9){const y=gauss(r)*2.6;put(i,0,y,u,.05);tint(i,.28+.3*r(),Math.max(-.6,Math.min(.5,y*.25)),0)}
      else{put(i,0,gauss(r)*7,u,.2);tint(i,.2+.5*r(),.2,r()<.3?1:0)}
    }
  });

  /* ---------- 1 and 2: the elevation profile, its river, and the heartbeat ---------- */
  // Chapter 1's map is a side view of the drive from Camelback to Snowbowl (route package, P6). Its line is input
  // here: Route.path(n,W,H,small), n points evenly spaced along it, [x,y,alt] with x and y as fractions of the view.
  // It ends at Snowbowl; orbit is the route's own detour. Without a live route the river keeps figures.js's trail.
  let profKey='',profXY=null,profAlt=null;
  function profile(e){
    const q=window.Route&&Route.live&&Route.path?Route.path(PP,e.W,e.H,e.small):null;
    if(!q||q.length<PP)return null;
    const key=e.W+'x'+e.H+(e.small?'t':'w');
    if(key===profKey)return profXY;
    profXY=new Float32Array(PP*2);profAlt=new Float32Array(PP);
    let lo=Infinity,hi=-Infinity;for(let i=0;i<PP;i++){lo=Math.min(lo,q[i][2]);hi=Math.max(hi,q[i][2])}
    for(let i=0;i<PP;i++){profXY[i*2]=q[i][0]*e.W;profXY[i*2+1]=q[i][1]*e.H;profAlt[i]=(q[i][2]-lo)/((hi-lo)||1)}
    profKey=key;return profXY;
  }
  const riverAt=new Float32Array(PP*4),beatAt=new Float32Array(PP*4);
  // the lane narrows with altitude, so the same light is denser up high; compose's glint ramp makes it whiter
  function river(e,out){
    for(let i=0;i<PP;i++){const k=i*4;out[k]=profXY[i*2]-e.W/2;out[k+1]=e.H/2-profXY[i*2+1];out[k+2]=0;out[k+3]=lerp(2.1,.75,profAlt[i])}
    return out;
  }
  // The trace's place (P7's values: it breaks the portrait's frame by the same amount on both sides, and its right
  // end stays at .97W, where the noon iris opens).
  let traceKey='',traceAt=null;
  function trace(e){
    const {W,H,small}=e,key=W+'x'+H;if(key===traceKey)return traceAt;
    const cw=Math.min(W*.366,H*.57,728),cr=W>1120?.89:.93,o=.97-cr;
    let y=small?H*.402:H*.77,swing=Math.min(H*(small?.153:.30),270);
    // A tablet held upright: the portrait is short and high, so the trace hangs on its lower edge, as on a phone.
    if(!small&&H>W){
      const img=document.querySelector('#portraitArt img'),tall=img?img.offsetHeight:0;
      if(tall){const q=img.getBoundingClientRect();y=(q.top+q.bottom)/2+tall*.46;swing=Math.min(swing,tall*.5)}
    }
    traceKey=key;
    return traceAt={y,x:small?W*.11:W*(cr-o)-cw,wide:small?W*.78:W*(.97-cr+o)+cw,swing,rise:H*(small?.08:.15)};
  }
  const BEAT=[[0,0],[.076,0],[.12,-.055],[.168,0],[.248,0],[.271,.06],[.295,-.31],[.33,.168],[.36,0],[.422,0],[.466,-.061],[.522,0],[.634,0],[.667,-.03],[.70,0],[.778,0],[.805,.05],[.833,-.28],[.866,.142],[.89,0],[1,0]];
  const level=(pts,s)=>{let i=1;while(i<pts.length-1&&pts[i][0]<s)i++;const a=pts[i-1],b=pts[i];return a[1]+(b[1]-a[1])*clamp((s-a[0])/(b[0]-a[0]))};
  const CREST=window.Lights&&Lights.ridge?Lights.ridge.map(([x,y])=>[(x-380)/771,(396-y)/210]):[[0,0],[1,0]];
  // With a profile: the line lies down where it is, slides into the trace's place, and the beat rises out of it.
  // Without one: Camelback's ridge settles into the beat, as figures.js's pulse() does, in P7's place.
  function heartbeat(e,p,out){
    const {W,H}=e,t=trace(e),has=!!profile(e);
    const flat=S(1.18,1.62,p),settle=has?S(1.5,1.94,p):S(1.62,1.94,p);
    for(let i=0;i<PP;i++){
      const s=i/(PP-1),k=i*4,bx=t.x+t.wide*s,by=t.y+t.swing*level(BEAT,s);
      let x,y;
      if(has){
        const px=lerp(profXY[i*2],bx,flat),py=lerp(profXY[i*2+1],t.y-t.swing*.12*profAlt[i],flat);
        x=lerp(px,bx,settle);y=lerp(py,by,settle);
      }else{x=bx;y=t.y+lerp(-t.rise*level(CREST,s),t.swing*level(BEAT,s),settle)}
      out[k]=x-W/2;out[k+1]=H/2-y;out[k+2]=0;out[k+3]=1.45;
    }
    return out;
  }

  /* ---------- 2 to 4: the iris's ring, the motes, the form that becomes dust ---------- */
  // The edge of a circular cut, in six bands: opal round the noon iris, the rainbow's six round the eclipse. Band i % 6 is
  // also the rainbow's, so each color of the corona pours into its own.
  own('rim',0,(put,tint,{HERO,rng})=>{
    const r=rng(233);
    for(let i=0;i<HERO;i++){
      const row=i%6,a=place(i)*TAU,k=r(),q=1.012+(5-row)*.026+gauss(r)*(k<.8?.009:.03);
      put(i,Math.cos(a)*q,Math.sin(a)*q,gauss(r)*.006,k<.8?.11:.08);
      tint(i,row/5,0,r()<.02?1:0);
    }
  });
  // Motes in the sun over the desk: few are lit, the rest of the body waits unseen in the same air.
  const MOTES=1300;
  own('motes',0,(put,tint,{HERO,rng})=>{
    const r=rng(241);
    for(let i=0;i<HERO;i++){
      // each comes in from its own side of the ring
      const a=place(i)*TAU,far=Math.pow(r(),.6),y=Math.sin(a)*far,x=Math.cos(a)*far*.8+y*.3+.08;
      put(i,x,y,r()*2-1,i<MOTES?.35+.6*r()*r():0);
      tint(i,r()<.12?.8:r()*.6,0,i<MOTES&&r()<.2?1:0);
    }
  });
  /* The form's printed fields, as dust lying in their places on the paper (unit space: the sheet of paper, -1 to 1), and where
     each grain goes. About 60% of the fields were cut: those blow away across the open desk to the left, thinning out. The kept
     ones go the other way and land as the tablet's fields. */
  const FORM=[];
  {const r=L.rng(401);
    for(let j=0;j<32;j++){const y=.80-j*.0535,cols=j<9?3:j%5===4?1:2;
      for(let c=0;c<cols;c++){const x0=-.86+c*1.74/cols,len=(1.6/cols)*(.45+.5*r());FORM.push({x:x0,y,len,cut:r()<.6||(j>6&&j<14&&r()<.75)})}}}
  const HELD=FORM.filter(f=>!f.cut);
  function fieldOf(r){const f=FORM[Math.floor(r()*FORM.length)];return [f,r()]}
  own('form',0,(put,tint,{HERO,rng})=>{
    const r=rng(409);
    for(let i=0;i<HERO;i++){
      const [f,u]=fieldOf(r),line=r()<.72;
      put(i,f.x+u*f.len,f.y+(line?gauss(r)*.0022:gauss(r)*.011),0,line?.10:.05);
      tint(i,f.cut?.62+.38*r():.0+.22*r(),0,r()<.01?1:0);
    }
  });
  own('fields',0,(put,tint,{HERO,rng})=>{
    const r=rng(409),s=rng(419);
    for(let i=0;i<HERO;i++){
      const [f,u]=fieldOf(r),line=r()<.72;gauss(r);r();r();     // the same draws as 'form', so grain i is the same grain
      if(f.cut){
        // off with the wind, thinning to nothing
        put(i,f.x-3.2-5.2*s(),f.y*.7+.1+1.7*s(),gauss(s)*.8,.012);
      }else{
        const k=HELD.indexOf(f),n=HELD.length,row=Math.floor(k/2),two=k%2,y=.80-row*1.62/Math.ceil(n/2);
        put(i,(two?.06:-.82)+u*.74,y+(line?gauss(s)*.004:gauss(s)*.02),0,line?.09:.05);
      }
      tint(i,f.cut?.62+.38*s():.22*s(),0,s()<.012?1:0);
    }
  });
  // Where the desk's sheet of paper and tablet are: the same numbers the thread puts in their transforms (pigment-thread.js),
  // about the same point (40% 66%), read as a place, a size and a turn.
  let deskKey='',desk=null;
  function box(e){
    const key=e.W+'x'+e.H;if(key===deskKey&&desk)return desk;
    const el=document.querySelector('.stillLife');if(!el||!el.offsetHeight)return desk;
    const [tx,ty]=getComputedStyle(el).translate.split(' ').map(v=>parseFloat(v)/100||0);
    desk={x:el.offsetLeft+tx*el.offsetWidth,y:el.offsetTop+ty*el.offsetHeight,w:el.offsetWidth,h:el.offsetHeight};deskKey=key;
    return desk;
  }
  function laid(e,dx,dy,deg,yaw){
    const b=box(e)||{x:e.W*.6,y:e.H*.2,w:e.H*.38,h:e.H*.57},a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),sq=Math.cos(yaw*Math.PI/180);
    // the sheet's middle, seen from the point it turns about
    const mx=.1*b.w*sq,my=-.16*b.h,x=b.x+(.4+dx)*b.w+mx*c-my*s,y=b.y+(.66+dy)*b.h+mx*s+my*c;
    return {pos:[x-e.W/2,e.H/2-y,0],scl:[b.w/2*sq,b.h/2,b.w/2],rot:[0,0,-a],turb:.3};
  }
  const paperAt=(e,p)=>{const inStep=S(2.2,2.65,p),cross=S(3.02,3.63,p),out=S(4.1,4.7,p);
    return laid(e,-.21*cross,.76*(1-inStep)+.12*cross+.14*out,18-12*inStep-18*cross+3*out,0)};
  const tabletAt=(e,p)=>{const cross=S(3.02,3.63,p),out=S(4.1,4.7,p);
    return laid(e,.10+(e.small?1.95:1.75)*(1-cross),.52*(1-cross)-.19*out,13-10*cross,-53+56*cross)};
  // The sunlight over the desk.
  const shaftAt=e=>{const b=box(e)||{x:e.W*.6,y:e.H*.2,w:e.H*.38,h:e.H*.57};
    return {pos:[b.x+b.w*.5-e.W/2,e.H/2-b.y-b.h*.46,0],scl:[b.w*(e.small?1.1:1.0),b.h*.72,e.H*.2],rot:[e.now*.02,0,0],turb:e.H*.026}};

  /* ---------- 5: the rainbow that becomes one stream ---------- */
  // What stands in front of the light: the painter's outlines (scenes.json, storm's `occluders`), drawn at half size, so it
  // goes soft at a trunk's edge and passes behind it. Made once per view, a chapter early.
  let frontKey='';
  function front(e){
    const {W,H,small}=e,key=W+'x'+H;if(key===frontKey||!L.occlude)return;
    const s=(window.Paintings&&Paintings.scenes||[]).find(x=>x.id==='storm'),o=s&&s.features&&s.features.occluders;
    if(!o){frontKey=key;return}
    const sc=scene('storm',small),f=fit(sc,W,H,small),c=small?sc.tall:sc.wide,own=small&&o.tall,k=.5;
    const el=document.createElement('canvas'),g=el.getContext('2d');el.width=Math.ceil(W*k);el.height=Math.ceil(H*k);
    g.fillStyle='#000';g.fillRect(0,0,el.width,el.height);g.fillStyle='#fff';
    for(const line of own?o.tall:o.sheet){
      g.beginPath();
      for(const [u,v] of line){const x=own?c[0]+u*c[2]:u,y=own?c[1]+v*c[3]:v;g.lineTo((x*f.s+f.ox)*k,(y*f.s+f.oy)*k)}
      g.closePath();g.fill();
    }
    if(L.occlude(el))frontKey=key;
  }
  // Six rows are the bands, the outer one red; row 6 is the white stream they become; row 7 the pool it lands in.
  own('streams',1,(put,tint,{HERO,rng})=>{
    // The corona opens at its upper right and lies down along the arc: over the top, down the left, its foot in the pool.
    const r=rng(227);
    for(let i=0;i<HERO;i++){
      const row=i%6,u=(place(i)+.875)%1,k=u>.62?r():.1+.9*r(),low=(u-.62)/.38;
      if(k<.16&&u>.62){put(i,6,gauss(r)*.5,low,.07);tint(i,.4,0,1)}
      else if(k<.265&&u>.62){put(i,7,gauss(r)*.6,r(),.035);tint(i,.4,0,1)}
      else if(k<.76){const y=gauss(r)*.42;put(i,row,y,u,.085);tint(i,row/5,Math.max(-.5,.42-Math.abs(y-.12)*1.5),0)}
      else if(k<.975){put(i,row,gauss(r)*.95,u,.035);tint(i,row/5,0,0)}
      else{put(i,row,gauss(r)*.9,u,.13);tint(i,row/5,0,1)}
    }
  });
  const bowAt=new Float32Array(PP*4*8);
  let bowKey='';
  // The arc is the painting's own faint rainbow (features.rainbow: a centre and two radii). Without it, a circle of the
  // same kind: out of the frame at the upper right, down to the main pool.
  function bow(e,out){
    const {W,H,small}=e,key=W+'x'+H+(small?'t':'w');if(key===bowKey)return out;
    const sc=scene('storm',small),f=fit(sc,W,H,small),s=(window.Paintings&&Paintings.scenes||[]).find(x=>x.id==='storm'),q=s&&s.features&&s.features.rainbow;
    const c=small?sc.tall:sc.wide;let cx,cy,inner,outer;
    if(q){
      // on a phone, fractions of its own crop: cx and the radii of the width, cy of the height
      const v=small?q.tall:q.sheet,k=small?c[2]:1;
      cx=small?c[0]+v.cx*k:v.cx;cy=small?c[1]+v.cy*c[3]:v.cy;inner=v.r0*k;outer=v.r1*k;
    }else{const px=sc.pool[0],py=sc.pool[1];inner=small?560:820;outer=small?720:1060;cx=px-40+(inner+outer)/2;cy=py+30}
    const [px,py]=world(f,W,H,sc.pool[0],sc.pool[1]),[ox,oy]=world(f,W,H,cx,cy),R0=inner*f.s,R1=outer*f.s,band=(R1-R0)/6;
    const foot=Math.PI+Math.max(-.35,Math.min(.5,Math.asin(Math.max(-1,Math.min(1,(oy-py)/((R0+R1)/2))))));   // where the arc comes down to the pool's height
    const first=Math.acos(Math.max(-1,Math.min(1,(W*.56-ox)/R1)));              // a little outside the frame, upper right
    const rad=n=>R1-band*(n+.5),start=Math.min(first,foot-.4);
    for(let k=0;k<6;k++)for(let i=0;i<PP;i++){
      const t=i/(PP-1),n=(k*PP+i)*4,a=lerp(start,foot,t),close=S(.70,1,t),R=lerp(rad(k),lerp(rad(k),rad(2.5),.94),close);
      const x=ox+Math.cos(a)*R,y=oy+Math.sin(a)*R,j=S(.86,1,t);
      out[n]=lerp(x,px,j);out[n+1]=lerp(y,py+H*.012,j);out[n+2]=0;out[n+3]=lerp(band,band*.16,S(.72,1,t));
    }
    // the one stream: the last of the arc, white, then the pool
    for(let i=0;i<PP;i++){
      const t=i/(PP-1),a=lerp(lerp(start,foot,.84),foot,t),x=ox+Math.cos(a)*rad(2.5),y=oy+Math.sin(a)*rad(2.5),j=S(.1,1,t),n=(6*PP+i)*4,m=(7*PP+i)*4;
      out[n]=lerp(x,px,j);out[n+1]=lerp(y,py,j);out[n+2]=0;out[n+3]=band*.22;
      out[m]=px+Math.cos(t*TAU)*sc.pool[2]*f.s*.72;out[m+1]=py+Math.sin(t*TAU)*sc.pool[3]*f.s*.7;out[m+2]=0;out[m+3]=sc.pool[3]*f.s*.3;
    }
    bowKey=q||!s?key:'';        // keep looking for the painter's arc until it comes
    return out;
  }

  /* ---------- 6: the number ---------- */
  function inked(text){
    const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
    const px=260,font='800 '+px+'px Archivo, "Segoe UI", Arial, sans-serif';
    g.font=font;
    c.width=Math.ceil(g.measureText(text).width*1.3+80);c.height=Math.ceil(px*1.45);
    g.font=font;g.fillStyle=g.strokeStyle='#fff';g.textBaseline='alphabetic';g.textAlign='center';g.lineJoin='round';
    if('letterSpacing' in g)g.letterSpacing='-5px';
    let found=null;
    for(let pass=0;pass<3;pass++){
      if(pass){g.lineWidth=px*.055*pass;g.strokeText(text,c.width/2,px*1.08)}
      else g.fillText(text,c.width/2,px*1.08);
      const d=g.getImageData(0,0,c.width,c.height).data,pts=[];
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
      for(let y=0;y<c.height;y+=2)for(let x=0;x<c.width;x+=2)if(d[(y*c.width+x)*4+3]>120){
        pts.push(x,y);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      }
      if(!pts.length)return null;
      found={pts,n:pts.length/2,half:(x1-x0)/2,cx:(x0+x1)/2,cy:(y0+y1)/2};
      if(found.n*4/((x1-x0+1)*(y1-y0+1))>.3)break;
    }
    return found;
  }
  // The number of pull requests Sam reviewed this year, and exactly that many larger grains in it. Copper on the left to gold
  // on the right, as the low sun would light it; a few snow crystals hang in the air around it.
  const COUNT='379',FLAKES=379,CRYSTALS=15;
  let TALL=.46;                 // its half height against its half width, measured from the face when it is drawn
  own('glyph',0,(put,tint,{HERO,rng})=>{
    const ink=inked(COUNT);
    if(!ink)return false;
    let y0=1e9,y1=-1e9;for(let k=1;k<ink.pts.length;k+=2){if(ink.pts[k]<y0)y0=ink.pts[k];if(ink.pts[k]>y1)y1=ink.pts[k]}
    TALL=(y1-y0)/2/ink.half;glyphKey='';
    const r=rng(229),body=Math.floor(HERO*.86),near=Math.floor(HERO*.965),snow=CRYSTALS*130;
    const pick=()=>{const k=Math.floor(r()*ink.n)*2;return [(ink.pts[k]+(r()-.5)*2-ink.cx)/ink.half,-(ink.pts[k+1]+(r()-.5)*2-ink.cy)/ink.half]};
    const color=(x,y)=>clamp(.44+.36*x-.2*y+gauss(r)*.09);
    // which way the nearest edge faces, and how near it is: 0 deep inside, 1 at the edge
    const IW=Math.ceil(ink.cx+ink.half)+24,IH=Math.ceil(y1)+24,inside=new Uint8Array(IW*IH);
    for(let k=0;k<ink.pts.length;k+=2)for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]])inside[(ink.pts[k+1]+b)*IW+ink.pts[k]+a]=1;
    const edge=(px,py)=>{let nx=0,ny=0,n=0;for(let j=0;j<12;j++){const a=j/12*TAU,c=Math.cos(a),s=Math.sin(a);
      for(const q of [5,10])if(!inside[Math.round(py+s*q)*IW+Math.round(px+c*q)]){nx+=c;ny-=s;n++}}
      const l=Math.hypot(nx,ny)||1;return [nx/l,ny/l,Math.min(1,n/9)]};
    const THICK=.085,SUN=[.86,.5],rims=[];
    for(let k=0;k<ink.pts.length;k+=2){const e=edge(ink.pts[k],ink.pts[k+1]);if(e[2]>.85)rims.push(k,e[0],e[1])}
    const unit=(x,y)=>[(x-ink.cx)/ink.half,-(y-ink.cy)/ink.half];
    const flake=[];for(let j=0;j<CRYSTALS;j++)flake.push([(r()*2-1)*1.75,(r()*2-1)*1.15+.1,.06+.06*r(),r()*TAU,(r()-.5)*.5]);
    for(let i=0;i<HERO;i++){
      const [x,y]=pick();
      if(i<FLAKES){put(i,x,y,THICK+.01,.5);tint(i,color(x,y),0,r()<.4?1:.3)}
      else if(i<body&&i%10<3&&rims.length){
        // the sides: from the face back into the slab, dark unless they look at the sun
        const j=Math.floor(r()*rims.length/3)*3,k=rims[j],[sx,sy]=unit(ink.pts[k]+(r()-.5)*2,ink.pts[k+1]+(r()-.5)*2),face=rims[j+1]*SUN[0]+rims[j+2]*SUN[1];
        put(i,sx,sy,THICK*(1-2*Math.pow(r(),.8)),.10*(.6+.8*r()));tint(i,clamp(color(sx,sy)-.12),face>0?-.15+.95*face:-.95,0);
      }
      else if(i<body){
        const px=x*ink.half+ink.cx,py=-y*ink.half+ink.cy,[nx,ny,n]=edge(px,py),face=nx*SUN[0]+ny*SUN[1];
        put(i,x,y,THICK*(1-.35*n*n),.165*(.6+.8*r()));tint(i,color(x,y),Math.max(-.85,Math.min(.95,n*face*1.15+.06)),0);
      }
      else if(i<near){put(i,x+gauss(r)*.045,y+gauss(r)*.045,gauss(r)*.08,.05);tint(i,color(x,y),0,0)}
      else if(i<near+snow){
        // a crystal: six arms, each with a pair of small branches
        const [cx,cy,size,turn,z]=flake[(i-near)%CRYSTALS],arm=Math.floor(r()*6)*TAU/6+turn,q=Math.sqrt(r()),side=r()<.4?(r()<.5?-1:1):0,b=side?.55+.3*Math.round(r()):0;
        const u=side?b:q,v=side?side*r()*.28:0,ux=Math.cos(arm),uy=Math.sin(arm);
        put(i,cx+(ux*(u+Math.abs(v)*.6)-uy*v)*size,cy+(uy*(u+Math.abs(v)*.6)+ux*v)*size,z,.10);tint(i,1,0,1);
      }else{put(i,gauss(r)*1.5,gauss(r)*.9,gauss(r)*.5,.05);tint(i,r(),0,r()<.2?1:0)}
    }
  });
  // The number's place: in the open sky over the Rim, clear of the ridge and left of the pine. ridge and pine are fractions
  // of the painting's crop: the ridge's highest point, and the pine's branches where the number passes them. It stands as
  // high as the wider number did, so 379 is narrower in the same sky.
  const RIM={wide:{ridge:.455,pine:.905},tall:{ridge:.274,pine:.70}};
  let glyphKey='',glyphAt=null;
  function glyphPlace(e){
    const {W,H,small}=e,[sx,sy,R]=e.sphere,words=!small&&W<=1100&&window.Paintings&&Paintings.reach?Paintings.reach(6)+Math.max(12,W*.02):0,
      key=[W,H,sx,sy,R,words].join();if(key===glyphKey)return glyphAt;
    const sc=scene('rim',small),f=fit(sc,W,H,small),c=small?sc.tall:sc.wide,q=small?RIM.tall:RIM.wide;
    const ridge=(c[1]+q.ridge*c[3])*f.s+f.oy,pine=(c[0]+q.pine*c[2])*f.s+f.ox,edge=Math.min(W-Math.max(14,W*(small?0:.035)),pine-W*.012);
    const foot=ridge-Math.max(small?20:26,H*(small?.028:.042));
    const k=Math.min(R*1.09,(edge-(small?W*.05:words))/2,Math.max(40,(foot-60)/(2*TALL)));      // beside the words on a small window, never over them, and under the menu on a low one
    glyphKey=key;
    return glyphAt={x:Math.max(words+k,Math.min(sx,edge-k)),y:Math.min(sy,foot-k*TALL),k};
  }
  // What it counts, in words under it: up when the number has gathered, away when it turns into something else or lets go.
  let said=null,saidAt='';
  function counted(e,p,k){
    if(said===null)said=document.querySelector('.counted')||false;if(!said)return;
    const up=p>5.8&&p<6.2?S(5.87,5.96,p)*(1-S(6.1,6.17,p))*(1-S(0,.4,k)):0;
    const g=up?glyphPlace(e):null,now=g?[up.toFixed(3),g.x.toFixed(1),(g.y+g.k*TALL).toFixed(1)].join():'0';
    if(now===saidAt)return;saidAt=now;said.style.opacity=up?up.toFixed(3):'0';if(g){said.style.left=g.x.toFixed(1)+'px';said.style.top=(g.y+g.k*TALL).toFixed(1)+'px'}
  }
  const glyphSide=e=>{const {x,y,k}=glyphPlace(e);return {pos:[x-e.W/2,e.H/2-y,0],scl:[k,k,k],rot:[e.pan*.2+.17*Math.sin(e.now*.23),.05-e.focus*.12,0],turb:.5}};      // it sways a little, so its sides show
  const glyphRoom=e=>Math.pow(e.sphere[2]*1.09/294,2);

  /* ---------- 7: the night painting's sky ---------- */
  // The flakes rise to the night painting's own stars (1:45 AM, looking north: Cassiopeia, Cepheus, Polaris, Errai,
  // Andromeda), in the painting's sheet, so each lands on its painted star. The 800 brightest are the 800 flakes
  // and then the planet's 800 brighter lights. A faint band rises through Cassiopeia, left of the planet; the pool
  // the painter left for the planet stays dark.
  own('stars',0,(put,tint,{HERO,rng})=>{
    const {small}=view(),sc=scene('night',small),r=rng(283),X=x=>unitX(sc,x),Y=y=>unitY(sc,y),[px,py,pr]=sc.pool;
    // the sky this painting shows: the whole sheet's, or on a phone its own tall crop's, down to the ridge (a third
    // of the way), with some to spare on every side for the flakes to rise into
    const [cx,cy,cw,ch]=small?sc.tall:sc.wide,x0=small?cx-cw*.15:0,x1=small?cx+cw*1.15:sc.sheet[0],y0=small?cy-ch*.06:0,y1=small?cy+ch*.325:sc.sky;
    // faint behind the words: the left of a wide view (a phone's words sit below the sky)
    const hush=x=>small?1:lerp(.28,1,S(.4,.52,(x-cx)/cw));
    const inPool=(x,y)=>Math.hypot(x-px,y-py)<pr*.95;
    // the stars thin out toward the planet's pool and toward the land: no edge anywhere
    const open=(x,y)=>(.04+.96*S(pr*.35,pr*1.5,Math.hypot(x-px,y-py)))*(1-S(.62,1,(y-y0)/(y1-y0)));
    const sky=()=>{let x,y,n=0;do{x=lerp(x0,x1,r());y=lerp(y0,y1,Math.pow(r(),.85))}while(r()>open(x,y)&&++n<40);return [x,y]};
    const bandAt=small?t=>[lerp(cx+cw*.16,cx+cw*.02,t)+20*Math.sin(t*3),lerp(y1,y0,t)]:t=>[lerp(1560,1020,t)+90*Math.sin(t*3),lerp(sc.sky,0,t)];
    for(let i=0;i<HERO;i++){
      if(i<sc.stars.length){
        const [x,y,mag,c,behind]=sc.stars[i],dim=behind&&!small||inPool(x,y),b=Math.min(1.8,1.4*Math.pow(10,-.22*(mag-.2)))*(dim?.22:1);   // faint behind the words, and where the planet will be
        put(i,X(x),Y(y),.02,b);tint(i,c<.1||c===1?1:c,c<.1||c===1?.3:.5,dim?0:1);continue;
      }
      if(i<800){
        const [x,y]=sky(),mag=3+2.4*Math.pow(r(),.6);
        put(i,X(x),Y(y),gauss(r)*.01,1.25*Math.pow(10,-.22*(mag-.2))*hush(x));tint(i,.55*r(),.2,mag<3.6&&hush(x)>.9?1:0);continue;
      }
      if(r()<.36){
        const t=r(),[bx,by]=bandAt(t),w=(small?70:150)*(.6+.8*noise(t*9))*Math.abs(gauss(r)),side=r()<.5?-1:1;
        if(noise(t*23+3)<.3&&r()<.6){put(i,X(bx),Y(by),0,0);tint(i,.5,0,0);continue}
        const x=bx+side*w*.95,y=by+side*w*.3;
        if(r()>open(x,y)){const [u,v]=sky();put(i,X(u),Y(v),gauss(r)*.02,.05*hush(u));tint(i,.5*r(),0,0);continue}
        put(i,X(x+gauss(r)*12),Y(y+gauss(r)*12),gauss(r)*.004,.08*Math.max(0,1-w/300)*hush(x)+.02*hush(x));tint(i,.2+.5*r(),0,0);
      }else{
        const [x,y]=sky();put(i,X(x),Y(y),gauss(r)*.02,(r()<.16?.16:.07)*hush(x));tint(i,.6*r(),0,r()<.02&&hush(x)>.9?1:0);
      }
    }
  });

  /* ---------- 9: snow glitter, the carve, the settle ---------- */
  // One tight point of gold rides the carve with a short spray of snow behind it, and a few crystals stay on the slope. The
  // line itself is the painting's: paintings.js uncovers it along the carve, and the point rides at its end.
  // Row 0 the point; row 1 the spray behind it; row 2 the slope, where the rest of the glitter stays.
  own('carve',1,(put,tint,{HERO,rng})=>{
    const r=rng(307);
    for(let i=0;i<HERO;i++){
      const k=r();
      if(k<.004){put(i,0,gauss(r)*.5,r(),.16);tint(i,1,0,0)}
      else if(k<.022){put(i,1,gauss(r)*.6,Math.pow(r(),1.5),.3+.3*r());tint(i,r()<.45?.05+.25*r():.6,0,r()<.2?1:0)}
      else if(k<.045){put(i,2,r()*2-1,r(),.14+.4*r()*r());tint(i,r()<.5?.6:r()<.6?.95:.25,0,r()<.4?1:0)}
      else{put(i,2,r()*2-1,r(),0);tint(i,.9,0,0)}
    }
  });
  const carveAt=new Float32Array(PP*4*3);
  let carveKey='',groove=null;
  function line(sc,e){
    const key=e.W+'x'+e.H+(e.small?'t':'w')+sc.carve.length;
    if(key===carveKey)return groove;
    const f=fit(sc,e.W,e.H,e.small),res=resample(sc.carve.map(([x,y])=>world(f,e.W,e.H,x,y)),PP);
    const [x0,y0]=world(f,e.W,e.H,sc.face[0],sc.face[1]),[x1,y1]=world(f,e.W,e.H,sc.face[2],sc.face[3]);
    groove={xy:res.xy,s:f.s,face:[x0,y0,x1,y1]};carveKey=key;
    return groove;
  }
  // head: how far along the line the point is, 0 to 1
  function carve(sc,e,head,out){
    const {xy,s,face}=line(sc,e),at=u=>{const g=clamp(u)*(PP-1),a=Math.min(PP-2,Math.floor(g)),b=g-a;return [lerp(xy[a*2],xy[a*2+2],b),lerp(xy[a*2+1],xy[a*2+3],b)]};
    const [hx,hy]=at(head),done=S(.955,1,head),size=(3.4+3.6*head)*s/.625;
    // which way the line is turning at the point: the snow goes to the outside
    const a=at(head-.05),b=at(head+.05),turn=(hx-a[0])*(b[1]-hy)-(hy-a[1])*(b[0]-hx),out1=clamp(Math.abs(turn)/60)*(turn>0?1:-1);
    for(let i=0;i<PP;i++){
      const t=i/(PP-1),k=i*4;
      // the point, which at the end of the line runs back along it as a thread of sun in the groove
      const q=at(t),an=t*TAU;
      out[k]=lerp(hx+Math.cos(an)*size*.35,q[0],done);out[k+1]=lerp(hy+Math.sin(an)*size*.35,q[1],done);out[k+2]=0;out[k+3]=lerp(size*.4,15*s/.625,done);   // at rest the groove is the painting's own: its grains have settled beside it
      // the spray: the last stretch of the line, lifted off it and thrown wide where it turns; at the end it has
      // settled as a dusting along the whole groove
      const m=(PP+i)*4,u=lerp(head-t*.11,1-t,done),w=at(u),go=at(u+.01),dx=go[0]-w[0],dy=go[1]-w[1],l=Math.hypot(dx,dy)||1,rise=Math.sin(Math.PI*Math.min(1,t*1.1+.05))*size*2.2*(1-done);
      out[m]=w[0]+dy/l*rise*(out1||.4);out[m+1]=w[1]-dx/l*rise*(out1||.4)+rise*.55;out[m+2]=0;out[m+3]=(1+size*1.5*t)*(1+done*6);
      const n=(2*PP+i)*4;
      out[n]=(face[0]+face[2])/2;out[n+1]=lerp(face[1],face[3],t);out[n+2]=0;out[n+3]=(face[2]-face[0])*.4;
    }
    return out;
  }

  /* ---------- 8: blown sand ---------- */
  // Rows 0 to 4 are sand running low along the ground, each farther back than the last; rows 5 and 6 a dust devil far off,
  // its foot and its funnel, where there is a horizon free for one: in front of the raked sand it reads as a stain, so there
  // they are two more ribbons (more). GROUND is where the landing picture's land is, in fractions of the view (hooks/landing.py).
  const GROUND={wide:{top:.60,foot:.97,more:[.665,.80]},tall:{top:.345,foot:.47,more:[.368,.425]},
    tablet:{top:.43,foot:.60,devil:[.075,.292],tall:.075}},upright=()=>!!(window.Paintings&&Paintings.upright&&Paintings.upright('landing'));      // round 6: the ship is larger, so its sand starts lower
  own('sand',1,(put,tint,{HERO,rng})=>{
    const r=rng(443);
    for(let i=0;i<HERO;i++){
      const k=r();
      if(k<.80){
        const row=Math.floor(r()*5),u=r(),gust=noise(u*9+row*3.7);
        // the backs of the ribbons catch the sun (a dark foot under them reads as stitching)
        const v=Math.pow(r(),2.2)*(1+2.4*gust)-.2;
        put(i,row,v,u,(.004+.24*Math.pow(gust,3))*(r()<.1?1.8:1));tint(i,r()<.7?.6+.4*r():.1+.4*r(),Math.max(0,Math.min(.8,v*.6)),r()<.012?1:0);
      }else if(k<.83){put(i,5,gauss(r),r(),.03);tint(i,.3+.5*r(),0,0)}
      else{
        // the devil far off, as the eye sees a hollow column: dense at its two edges, the right one in the sun
        const f=r()*TAU,v=Math.sin(f)+gauss(r)*.07;
        put(i,6,v,Math.pow(r(),.85),.030);tint(i,.15+.45*r(),Math.max(-.95,Math.min(.95,-v*1.05)),0)}
    }
  });
  const sandAt=new Float32Array(PP*4*7);
  function sand(e,out){
    const {W,H,small,now}=e,g=small?GROUND.tall:upright()?GROUND.tablet:GROUND.wide;
    for(let row=0;row<5;row++)for(let i=0;i<PP;i++){
      const t=i/(PP-1),n=(row*PP+i)*4,d=row/4,y=lerp(g.foot,g.top+.015,Math.pow(d,.75));
      out[n]=lerp(-.6,.6,t)*W;
      out[n+1]=H/2-H*(y+.010*(1-d*.6)*Math.sin(t*7+row*2.1+now*.2)+.006*Math.sin(t*17-now*.5+row));
      out[n+2]=0;out[n+3]=H*lerp(.016,.004,d);
    }
    if(g.more){
      for(let j=0;j<2;j++)for(let i=0;i<PP;i++){
        const t=i/(PP-1),n=((5+j)*PP+i)*4,d=(g.foot-g.more[j])/(g.foot-g.top);
        out[n]=lerp(-.6,.6,t)*W;
        out[n+1]=H/2-H*(g.more[j]+.010*(1-d*.6)*Math.sin(t*6+j*2.9+now*.17)+.005*Math.sin(t*15-now*.4+j*1.7));
        out[n+2]=0;out[n+3]=(j?-1:1)*H*lerp(.011,.004,d);      // the funnel's grains are lit from the other side
      }
      return out;
    }
    // the devil leans and wanders; its funnel turns quickly and opens upward
    const bx=(g.devil[0]-.5)*W+Math.sin(now*.11)*W*.02,by=H/2-g.devil[1]*H,tall=g.tall*H;
    for(let i=0;i<PP;i++){
      const t=i/(PP-1),a=t*TAU,n=(5*PP+i)*4,m=(6*PP+i)*4,turn=t*TAU*23-now*3.4,w=H*(.004+.026*Math.pow(t,1.4));
      out[n]=bx+Math.cos(a)*H*.022;out[n+1]=by+Math.sin(a)*H*.004;out[n+2]=0;out[n+3]=H*.004;
      out[m]=bx+Math.sin(t*2.2+now*.3)*H*.02*t+H*.05*t*t+Math.sin(turn*.18)*w*.16;out[m+1]=by+t*tall;out[m+2]=0;out[m+3]=w*(1+.12*Math.sin(turn*.31));
    }
    return out;
  }
  // 8 to 9: the great devil. The desert's own sand turns up off the ground round a leaning axis, five arms winding up into a wide
  // crown. y is its height (-1 the foot, 1 the crown); it is lit on whichever side has turned to the sun (lit: -1).
  own('devil',0,(put,tint,{HERO,rng})=>{
    const r=rng(457);
    for(let i=0;i<HERO;i++){
      const h=place(i),k=r(),arm=i%5,wide=.07+.10*h+.83*Math.pow(h,2.3),loose=k<.72?.05:k<.94?.16:.5;
      const a=arm/5*TAU+h*TAU*1.9+gauss(r)*(.16+.1*h),d=wide*(1+gauss(r)*loose),skirt=h<.07?(1-h/.07)*.5*r():0;
      put(i,Math.cos(a)*(d+skirt),h*2-1+gauss(r)*.02,Math.sin(a)*(d+skirt),k<.72?.11:k<.94?.06:.08);
      tint(i,clamp(.15+.6*h+gauss(r)*.12),0,r()<.015?1:0);
    }
  });
  // The same dust as snow crystals, hanging for a moment as a winter halo: one full ring, a fainter second, and the two
  // bright places beside the sun.
  own('halo',0,(put,tint,{HERO,rng})=>{
    const r=rng(449);
    for(let i=0;i<HERO;i++){
      const k=r();
      if(k<.62){
        const a=place(i)*TAU,f=r()*TAU,q=.115*Math.pow(r(),.45)*(1+.35*Math.sin(a*3+f)),d=.76+Math.cos(f)*q,y=Math.sin(f)*q*1.8;
        put(i,Math.cos(a)*d,Math.sin(a)*d,y,.06);tint(i,clamp(.95-(d-.66)*4),Math.max(-.95,Math.min(.95,-.85*Math.cos(f)+.3*Math.sin(f))),r()<.03?1:0)}
      else if(k<.80){const a=place(i)*TAU,f=r()*TAU,q=.05*Math.pow(r(),.5),d=1.08+Math.cos(f)*q;put(i,Math.cos(a)*d,Math.sin(a)*d,Math.sin(f)*q*2,.035);tint(i,.25+.5*r(),-.8*Math.cos(f),r()<.03?1:0)}
      else if(k<.90){const s=r()<.5?-1:1;put(i,s*(.70+Math.abs(gauss(r))*.07),gauss(r)*.055,gauss(r)*.03,.07);tint(i,.7+.3*r(),0,r()<.1?1:0)}
      else{const a=r()*TAU,d=Math.sqrt(r())*1.35;put(i,Math.cos(a)*d,Math.sin(a)*d,gauss(r)*.2,.10);tint(i,.4+.3*r(),0,r()<.5?1:0)}
    }
  });

  /* ---------- 6, hover: the five words as a chalk git graph ---------- */
  // repository (the box the main line starts from), branch (the fork), commit (a filled dot), pull request (a ring
  // with an arrow down to main), merge (a double ring). Chalk skips on the board and leaves dust under it.
  own('chalk',0,(put,tint,{HERO,rng})=>{
    const r=rng(311),strokes=[];
    const seg=(a,b,w=1)=>strokes.push({pts:[a,b],w});
    const curve=(a,c,b,w=1)=>{const pts=[];for(let j=0;j<=16;j++){const t=j/16,s=1-t;pts.push([s*s*a[0]+2*s*t*c[0]+t*t*b[0],s*s*a[1]+2*s*t*c[1]+t*t*b[1]])}strokes.push({pts,w})};
    const ring=(x,y,rad,w=1)=>{const pts=[];for(let j=0;j<=28;j++){const a=j/28*TAU+.3;pts.push([x+Math.cos(a)*rad*(1+.04*Math.sin(a*3)),y+Math.sin(a)*rad])}strokes.push({pts,w})};
    const M=-.32,Bn=.3;
    seg([-1.02,M],[1.28,M+.012],1.15);
    seg([-1.3,M-.12],[-1.04,M-.12]);seg([-1.04,M-.12],[-1.04,M+.12]);seg([-1.04,M+.12],[-1.3,M+.12]);seg([-1.3,M+.12],[-1.3,M-.12]);
    ring(-.66,M,.065,1.1);
    curve([-.61,M+.04],[-.5,Bn],[-.25,Bn]);seg([-.25,Bn],[.42,Bn+.008]);curve([.42,Bn],[.72,Bn],[.82,M+.07]);
    ring(-.1,Bn,.06);for(let j=0;j<5;j++)ring(-.1,Bn,.012+j*.01,.6);
    ring(.27,Bn,.06);seg([.5,Bn-.06],[.6,Bn-.16]);seg([.6,Bn-.16],[.53,Bn-.155]);seg([.6,Bn-.16],[.605,Bn-.09]);
    ring(.88,M,.075,1.1);ring(.88,M,.045,.8);
    const lens=strokes.map(s=>{let l=0;for(let j=1;j<s.pts.length;j++)l+=Math.hypot(s.pts[j][0]-s.pts[j-1][0],s.pts[j][1]-s.pts[j-1][1]);return l*s.w});
    const total=lens.reduce((a,b)=>a+b,0);
    for(let i=0;i<HERO;i++){
      if(i%13===12){put(i,r()*2.6-1.3,r()*1.2-.6,gauss(r)*.2,.02);tint(i,.6+.4*r(),0,0);continue}   // the board's old dust
      let u=r()*total,n=0;while(n<strokes.length-1&&u>lens[n]){u-=lens[n];n++}
      const sk=strokes[n],f=u/lens[n]*(sk.pts.length-1),j=Math.min(sk.pts.length-2,Math.floor(f)),t=f-j;
      const a=sk.pts[j],b=sk.pts[j+1],x=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t);
      const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,along=n*7.3+(j+t)*l*40;
      const skip=noise(along*.9)*.7+noise(along*3.7)*.3;                             // the board's tooth
      if(r()<.04){put(i,x+gauss(r)*.01,y-Math.abs(gauss(r))*.09,gauss(r)*.01,.05);tint(i,.1,0,0);continue}   // dust under the stroke
      const w=.011*sk.w*(.7+.6*noise(along*.4));
      put(i,x-dy/l*gauss(r)*w,y+dx/l*gauss(r)*w,gauss(r)*.006,skip<.34?.03:.17+.12*skip);
      tint(i,.02+.1*r(),.35,0);
    }
  });
  // The hover: pointing at (or focusing) chapter 6's program link. The journey's own `shape` is the lab's.
  const chalk={want:0,cur:0,k:0,t:0};
  function listen(){
    const a=document.querySelector('#passages a[href="#ai-adoption-program"]');
    if(!a)return;
    const on=()=>{chalk.want=1},off=()=>{chalk.want=0};
    a.addEventListener('pointerenter',on);a.addEventListener('focus',on);
    a.addEventListener('pointerleave',off);a.addEventListener('blur',off);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',listen);else listen();
  function leaning(e,p){
    const dt=Math.min(.05,Math.max(0,e.now-chalk.t));chalk.t=e.now;
    const want=p>5.92&&p<6.14&&chalk.want?1:0;
    if(want!==chalk.cur){if(chalk.cur&&chalk.k>.002)chalk.k=Math.max(0,chalk.k-dt*3.6);else{chalk.cur=want;chalk.k=0}}
    else if(chalk.cur)chalk.k=Math.min(1,chalk.k+dt*2.1);
    return chalk.cur?chalk.k:0;
  }

  /* ---------- the score ---------- */
  const cutRadius=(e,u,cx,cy)=>(Math.hypot(Math.max(cx,1-cx)*e.W,Math.max(cy,1-cy)*e.H)+3)*Math.pow(u,2.3);
  const cutAt=(e,p,from,long,cx,cy)=>{const r=Math.max(1,cutRadius(e,clamp((p-from)/long),cx,cy));
    return {pos:[cx*e.W-e.W/2,e.H/2-cy*e.H,0],scl:[r,r,r],rot:[0,0,-.12*Math.sin(e.now*.3)],turb:1}};
  // For the flights that must read as one ribbon: grains leave nearly together, on one wide wind, with short trails.
  const asOne=(e,turn,o)=>{const far=1+.6*(e.film||0),w=Math.min(1,e.W/e.H*.9);
    return Object.assign({spread:.8,trail:.24,swirl:e.H*.012,gust:[e.H*.19*far*w,e.H*.85,turn,0]},o)};
  const faceUp=[0,Math.PI/2,0];
  let lastArc=null;

  function compose(p,e,st){
    e.at=p;
    const {W,H,small,now}=e,least=Math.min(W,H),had=st.B&&st.B.path||st.A&&st.A.path;
    if(p>3.5&&p<5.5)front(e);
    if(p<5.17||p>=6.17)counted(e,p,0);

    /* 0 to 1: the crest's dust, the fold's three bands, the river */
    if(p<1.14){
      const arc=Terrain.arc();if(arc)lastArc=arc;
      const c=arc||lastArc||{x:W/2,y:H/2,rho:least*.5,turn:0},rad=Math.max(c.rho*.5,c.rho-least*.03);
      // the bands sway against each other, each at its own speed: a grain's band is its seed's, and so is its speed
      const ring={pos:[c.x-W/2,H/2-c.y,0],scl:[rad,rad,rad*.4],rot:[0,Math.PI/2,-(c.turn||0)],flow:1.1*Math.sin(now*.16),turb:least*.004};
      const ridge={path:crest(e,crestAt),run:[0,1,.03*Math.sin(now*.2),1],turb:1.2};
      if(p<.5){
        const m=S(.02,.47,p),q=flight(m);
        const out=byDay(st,e,q,asOne(e,0,{a:'fireflies',b:'ring',morph:m,A:ridge,B:ring,front:[1,.15,.93,.12],calm:.17,
          bright:1+15*q*(1-m)*(1-.3*m)+2*q}));      // faint on the crest, a body of sand in the air
        out.alpha*=lerp(.5,1,S(.012,.07,p));      // at rest it is a breath on the ridge, not a spray
        const L=window.Palette&&Palette.light;if(L&&L.storm&&out.breeze){const k=L.storm*(1-S(.02,.16,p)),b=out.breeze;b.amount=lerp(b.amount,1.5,k);b.speed=lerp(b.speed,b.speed*5,k);b.streak=lerp(b.streak,.5,k);out.alpha=lerp(out.alpha,1,k)}      // the wind ahead of the rain
        if(document.documentElement.classList.contains('pastel'))out.alpha*=S(.06,.2,p);   // "Show painting": its mountain is not this one's crest
        return out;
      }
      const go=S(.46,.96,p),draw=S(.52,.98,p),ramp=S(.93,.996,p),has=!!profile(e);
      const water={path:has?river(e,riverAt):had,run:[0,Math.max(.02,draw),current('river',e,.03,S(.95,1,p)),1],glint:[draw,lerp(.06,.55,ramp),lerp(3,1.7,ramp),.9],turb:1.1};
      if(!water.path)return st;
      return byDay(st,e,flight(go),asOne(e,3,{a:'ring',b:'line',morph:go,A:ring,B:water,front:[-.8,-.5,.9,.14],calm:.42,
        pal:toward(OPAL,RIVER,S(.66,.97,p)),opal:[lerp(.55,.10,S(.66,.97,p)),H*.9,.05,1],dense:lerp(1,.62,go),haze:lerp(.8,.28,go),size:(2.6*Math.max(.55,Math.min(1.5,Math.min(H,W*.8)/900)))*lerp(1,.9,go)}));
    }

    /* 1 to 2: the river lies down and becomes the heartbeat; 2 to 3: its last point opens the noon iris */
    if(p<2.98){
      const has=!!profile(e),copper={pal:RIVER,opal:[.10,H*.9,.05,1],size:2.4*Math.max(.55,Math.min(1.5,Math.min(H,W*.8)/900)),dense:.62,haze:.28};
      if(p<1.5){
        const m=S(1.14,1.46,p);
        return byDay(st,e,flight(m)*.6,Object.assign({},copper,{a:'line',b:'line',morph:m,spread:.5,calm:.42,turn:5,swirl:least*.03,gust:[H*.09*(1+.6*e.film),H*.42,5,0],
          A:{path:has?river(e,riverAt):had,run:[0,1,current('river',e,.03,1),1],glint:[1,.55,1.7*(1-S(1.14,1.32,p)),.9],turb:1.1},
          B:{path:heartbeat(e,p,beatAt),run:[0,1,0,1],glint:[0,.2,0,0],turb:.5}}));
      }
      const cx=small?.89:.97,cy=small?.402:.77,sweep=(now*.46)%1.45,settled=S(1.86,1.98,p);
      const beat={path:heartbeat(e,p,beatAt),run:[S(2.1,2.24,p)*.99,1,0,1],glint:[sweep,.2,settled*(sweep<1.18?2.6*clamp((1.18-sweep)*6):0),0],turb:.5};
      const iris=cutAt(e,p,2.2,.4,cx,cy);
      if(p<2.37){
        const m=S(2.2,2.35,p);
        return byDay(st,e,flight(m)*.5,Object.assign({},copper,{a:'line',b:'rim',morph:m,spread:.45,calm:.7,swirl:0,gust:null,A:beat,B:iris,
          pal:toward(RIVER,OPAL,m),opal:[lerp(.1,.75,m),H*.7,.06,1.4],dense:lerp(.62,1,m)}));
      }
      const m=S(2.37,2.82,p);
      return byDay(st,e,flight(m),asOne(e,8,{a:'rim',b:'motes',morph:m,A:iris,B:shaftAt(e),front:[1,.2,.9,.16],bright:1+7*flight(m),size:lerp(2.6,3.4,m)*Math.max(.62,Math.min(1.5,Math.min(H,W*.8)/900)),calm:.5,blow:{slow:70,size:3.4,streak:.08},
        pal:toward(OPAL,GOLD,S(2.55,2.95,p)),opal:[.6*(1-m),H*.7,.06,1.4]}));
    }

    /* 3 to 4: the form's cut fields blow away, the kept ones pour into the tablet */
    const sunlit={pal:GOLD,opal:null,calm:.85,size:3.4*Math.max(.62,Math.min(1.5,Math.min(H,W*.8)/900)),blow:{slow:70,size:3.4,streak:.08}};
    if(p<4.12){
      const shaft=shaftAt(e),paper=paperAt(e,p),glass=tabletAt(e,p);
      shaft.scl[0]*=1+.5*S(3.6,3.9,p);        // wider than the tablet, so fewer cross its form
      if(p<3.2){
        // the motes come down onto the printed lines, unseen, and clearing() uncovers them line by line
        const m=S(3.01,3.1,p);
        return byDay(st,e,0,Object.assign({},sunlit,{a:'motes',b:'form',morph:m,spread:.7,swirl:least*.02,gust:[H*.05,H*.4,1,0],trail:.5,A:shaft,B:paper,pal:toward(GOLD,FIELDS,m)}));
      }
      if(p<3.72){
        const m=clamp((p-3.24)/.44),q=flight(m);
        return byDay(st,e,q*.8,{a:'form',b:'fields',morph:m,A:paper,B:glass,turn:11,spread:1.1,bright:1+2.4*q,front:[-.8,.55,.78,.24],trail:.3,pal:FIELDS,opal:[.12,H*.6,.05,1],
          calm:.5,blow:{slow:70,size:3.4,streak:.08,dir:.35},gust:[H*.20*(1+.6*e.film),H*.36,11,0],swirl:H*.07*(1+.6*e.film)});
      }
      // the tablet's screen takes them, and the motes are in the light again
      const m=S(3.74,3.98,p);
      return byDay(st,e,flight(m)*.4,Object.assign({},sunlit,{alpha:lerp(1,.6,m),a:'fields',b:'motes',morph:m,spread:.8,swirl:least*.03,gust:[H*.06,H*.4,13,0],trail:.5,A:glass,B:shaft,pal:toward(FIELDS,GOLD,m)}));
    }

    /* 4 to 5: the eclipse's corona in six colors opens into the six bands */
    const tx=small?.53:.75,ty=small?.24:.5;
    const down=current('bow',e,.10,S(4.86,5,p)),bands={path:bow(e,bowAt),run:[0,1,down,1],glint:[1,.08,0,.5],turb:1};
    const rainy={slow:640,fast:640,dir:-1.32,size:1.7,streak:.5,swirl:.05};
    if(p<5.16){
      const corona=cutAt(e,p,4.2,.42,tx,ty);
      if(p<4.36){
        const m=S(4.14,4.34,p);
        return byDay(st,e,flight(m)*.5,Object.assign({},sunlit,{a:'motes',b:'rim',morph:m,spread:.8,trail:.8,swirl:least*.05,gust:[H*.10,H*.4,15,0],A:shaftAt(e),B:corona,
          alpha:lerp(.6,1,m)*lerp(1,S(34,130,corona.scl[0]),S(4.15,4.21,p)),pal:toward(GOLD,BOW,m)}));
      }
      const m=clamp((p-4.36)/.5),q=flight(m),wet=S(4.5,4.66,p);
      return byDay(st,e,q,asOne(e,17,{a:'rim',b:'streams',morph:m,A:corona,B:bands,
        pal:BOW,opal:null,front:[-.8,.4,.9,.14],behind:S(4.74,4.9,p),guard:.85*S(4.7,4.84,p),calm:.85,
        blow:wet>.5?rainy:{},bright:1+2.6*q}));
    }

    /* 5 to 6: the pool bursts into the number */
    if(p<6.17){
      const m=S(5.17,5.9,p),q=flight(m),wet=p<5.36,g=glyphSide(e);
      const k=p>5.92?leaning(e,p):0;counted(e,p,k);
      const o={a:'streams',b:'glyph',morph:m,spread:1.1,turn:21,A:Object.assign({},bands,{run:[S(5.3,5.75,p)*.94,1,down,1]}),B:g,
        pal:toward(BOW,COPPER,S(5.36,5.66,p)),opal:null,bright:1+2.2*q,front:[.5,-.8,.86,.18],trail:.3,behind:1-S(5.2,5.34,p),guard:lerp(.85,.6,m),calm:.85,
        blow:wet?rainy:{slow:75,dir:-1.1,size:3.4,streak:.05,swirl:.9}};
      g.turb=Math.max(1,least*.0032);       // the number breathes
      if(k)Object.assign(o,{a:'glyph',b:'chalk',A:g,B:{pos:g.pos,scl:[g.scl[0]*.82,g.scl[0]*.82,g.scl[0]],rot:[e.pan*.15,-e.focus*.1,0],turb:.25},morph:k*k*(3-2*k),spread:.5,swirl:least*.06,gust:[H*.06,H*.4,0,0]});
      return byDay(st,e,k?0:q,o);
    }

    /* 6 to 7: the number lets go and rises, and the day goes out: pigment becomes light. From 6.55 on, chapter 7 as it was. */
    if(p>=6.6&&p<7.3)st.guard*=lerp(1,1.32,S(6.6,6.9,p));
    if(p<6.93&&st.B){
      const sky=onSheet(scene('night',small),e,300,{rot:[e.pan*.03,0,0]}),night=S(6.475,6.548,p);      // copper in the air until the sun has gone
      const alone=(small?.7:1.5)*S(6.42,6.54,p)*(1-S(6.68,6.84,p));
      if(p<6.58){
        const m=clamp((p-6.18)/.4),pal=st.pal;
        Object.assign(st,{a:'glyph',b:'stars',A:glyphSide(e),B:sky,morph:m,spread:1.7,swirl:least*lerp(.10,.05,m),
          size:lerp(2.6,2.3,m),bright:lerp(1.04,1.15,m)+.9*Math.sin(Math.PI*m)+alone,bloom:lerp(.9,1.05,m),fill:lerp(glyphRoom(e),1,m)});
        if(night<1){
          const keep=Object.assign({},st);
          byDay(st,e,flight(m),{turn:23,front:null,opal:[.4*(1-night),H*.9,.05,1],calm:.4});
          Object.assign(st,keep,{pigment:1-night,pal:toward(COPPER,pal,night),trail:.9*(1-night),gust:[H*.16*(1+.6*e.film)*(1-night),H*.42,23,0],
            bright:lerp(1+2.6*S(6.2,6.42,p),keep.bright,night),size:lerp(2.6*Math.max(.55,Math.min(1.5,Math.min(H,W*.8)/900)),keep.size,night),opal:[.4*(1-night),H*.9,.05,1],
            fill:night<.5?null:keep.fill,sizeVar:.85});
          st.breeze.amount*=1-night;
        }
      }else{
        const m=clamp((p-6.58)/.35),planet=st.B,room=Math.min(1.2,Math.pow(planet.scl[0]/198,2));
        Object.assign(st,{a:'stars',b:'planet',A:sky,B:planet,morph:m,spread:.7,swirl:least*.12,
          size:lerp(2.3,2.5,m),bright:lerp(1.15,1.25,m)+alone,bloom:lerp(1.05,1.1,m),fill:lerp(1,room,m)});
      }
      return st;
    }
    if(p<7.62)return st;

    /* 8: nothing in the corridor; then sand along the ground and a dust devil far off */
    if(p<7.95){st.alpha=0;st.A=null;return st}
    const blown={path:sand(e,sandAt),run:[0,1,now*.16,1],turb:1.4},gale={slow:120,fast:220,dir:.03,size:2.1,streak:.35,swirl:.25};
    const sc=scene('peaks',small),[from,to]=sc.line||sc.enter,SUNAT=small?[.5,.20]:[.70,.30];
    // where the devil stands: its foot on the ground beyond the ship, its crown in the sky where the halo will be
    const foot=small?[.94,.44]:upright()?[.92,.38]:[.80,.60],crown=small?[.56,.05]:[.70,.04],high=(foot[1]-crown[1])*H/2,R0=small?W*.46:H*.40;
    const devil={pos:[((foot[0]+crown[0])/2-.5)*W,(.5-(foot[1]+crown[1])/2)*H,0],scl:[R0,high,R0],rot:[.16,0,Math.atan2((foot[0]-crown[0])*W,high*2)],flow:now*.55,turb:2.5,lit:[0,0,1,-1]};
    if(p<8.36){
      // 8 to 9, first: the sand goes up
      const m=S(8.12,8.34,p),q=flight(m);
      return byDay(st,e,Math.max(q,.6*S(8.2,8.3,p)),{a:'sand',b:'devil',morph:m,spread:1.2,turn:27,A:blown,B:devil,front:[-.9,-.3,.7,.4],trail:.3,pal:SAND,opal:null,calm:.5,blow:Object.assign({},gale,{dir:lerp(.03,.35,q)}),
        alpha:S(7.95,8,p),bright:1+1.5*m,guard:.6*(1-S(8.12,8.26,p))});
    }
    if(p<8.6){
      // then it pales as it turns, lets go, and for a moment hangs as a whole halo of snow
      const m=S(8.37,8.53,p),q=flight(m),R=small?W*.42:H*.34;
      return byDay(st,e,Math.max(q,.6*(1-m)),{a:'devil',b:'halo',morph:m,spread:.9,turn:27,A:devil,B:{pos:[(SUNAT[0]-.5)*W,(.5-SUNAT[1])*H,0],scl:[R,R,R],rot:[.22,.34,now*.10],turb:2},
        front:[.2,-1,.8,.25],trail:.26,pal:toward(SAND,SNOW,S(8.36,8.5,p)),opal:[.45*q,H*.8,.05,1],calm:.5,blow:Object.assign({},gale,{dir:lerp(.35,.5,q)}),
        bright:lerp(2.5,1,m)+1.4*q});
    }
    // 9: the snow falls on the slope; the point rides the end of the line the painting is uncovering, on the painting's clock
    const head=S(0,1,(p-from)/(to-from)),m=S(8.6,8.8,p),R=small?W*.42:H*.34;
    return byDay(st,e,flight(m)*.7,{a:'halo',b:'carve',morph:m,spread:.9,turn:31,A:{pos:[(SUNAT[0]-.5)*W,(.5-SUNAT[1])*H,0],scl:[R,R,R],rot:[.22,.34,now*.10],turb:2},
      B:{path:carve(sc,e,head,carveAt),run:[0,1,0,1],glint:[0,.1,0,0],turb:.25},front:[0,-1,.82,.24],trail:.2,pal:SNOW,opal:null,size:2.1*Math.max(.55,Math.min(1.5,Math.min(H,W*.8)/900)),
      calm:.6,guard:.7*S(8.66,8.8,p),blow:{slow:16,fast:60,dir:-1.25,size:2.2,streak:.02,swirl:.8}});
  }
  L.compose=compose;L.heart=(e,out)=>heartbeat(e,2,out);

  // The warm-up builds figures.js's shapes while the picture is still black; build this file's too, one per idle
  // moment, so none is built while a visitor watches (about 2 MB of GPU memory each on a desktop).
  const KEYS=['form','fields','stars','sand','devil','halo','carve','chalk'];
  const rehearse=L.rehearse;
  if(rehearse)L.rehearse=()=>{
    rehearse();
    L.whenLive(()=>{
      const idle=window.requestIdleCallback||(f=>setTimeout(f,40)),keys=KEYS.slice();
      idle(()=>{const v=view();if(v.W&&v.H)roomFor(v)});
      const next=d=>{if(d&&d.timeRemaining&&d.timeRemaining()<6){idle(next);return}const k=keys.shift();if(!k)return;L.form(k);idle(next)};
      setTimeout(()=>idle(next),600);
    });
  };
  L.motifs={FLAKES,KEYS,compose,scene,fit,number:()=>glyphAt&&Object.assign({tall:TALL},glyphAt),crest:()=>{const v=view();return Array.from(crest(v,new Float32Array(PP*4)))}};   // for the checks
})();
