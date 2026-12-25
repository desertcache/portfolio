/* Route: chapter 1's elevation profile of the drive from Camelback to Snowbowl (package P6).
   Served as pigment-route.js (outputs/Camelback/route.js is Codex's), loaded before pigment-relief.js and the
   figures. build.py replaces the token below with route.json (heights from the Terrarium tiles along I-17, US-180,
   Snowbowl Road and the line of the gondola; Camelback's left end is the skyline the opening draws).

   The contract:
     Route.live                    true: the route drives the stops
     Route.layout(small,w,h)       {points:[[x,y] x5], handles:[[a,b,c,d] x4]} in fractions of the map (a stop, then
                                   the two Bezier control points to the next), called by pigment-relief.js on every
                                   resize. Stops: My story (Phoenix), The shelter (Glendale), DoorDash (3,000 ft north
                                   of Phoenix), The lab (Flagstaff), Starship (orbit, straight above the lab). The
                                   handles are least-squares fits to the profile between stops, so a Bezier trail
                                   follows the line closely; the last one is the vertical detour to orbit. Also lays
                                   out the chips (CSS variables on each .stops a)
     Route.handles(small)          the handles of the last layout, for the light's trail
     Route.profile(W,H,small)      {pts:[[x,y]...], alt:[ft...], stops:[[x,y] x5], orbit:[x,y], summit:[x,y],
                                   lab:i, hump:n} in pixels: the whole line, Camelback's skyline (its first `hump`
                                   points), the drive, the lift to 11,500 ft. stops are the five pins
     Route.path(n,W,H,small)       the line resampled to n points evenly by arc length: [[x,y,alt]...] in fractions.
                                   Cached per size and n, so it is cheap every frame: read it, don't write to it
     Route.skyline(W,H,small)      Camelback's skyline as the opening frames it (relief.js's camera at t=0), [[x,y]]
                                   in pixels, the same points as the first `hump` of profile().pts: for the fold
     Route.draw(ctx,w,h,t,phase,departure)   paints the profile into the map's 2D canvas (pigment-relief.js)
     Route.cover(phase)            how far the profile has replaced the 3D map (0 to 1): the fold's crossfade
   Heights on the line are the chapter stamps: Camelback 2,704 ft, Phoenix 1,100, Glendale 1,150, North of Phoenix
   3,000, Into the pines 6,500, Flagstaff 7,000, Snowbowl 11,500 (the top of the lifts; Agassiz Peak goes on up behind it). */
window.Route=(()=>{
  const DATA={"version":2,"source":"Terrarium elevation tiles (z10, z12) along I-17, US-180 and Snowbowl Road, then (z14) up the line of the Arizona Gondola to the top of the lifts, with Agassiz Peak beyond it; Camelback from the USGS grid the opening draws (camelback-dem). Road heights smoothed over about a mile.","camel":2704,"foot":1250,"stations":{"Camelback":0.0,"Phoenix":8.27,"Glendale":17.33,"Black Canyon City":55.23,"Sunset Point":64.37,"Camp Verde":95.33,"Munds Park":125.03,"Flagstaff":143.74,"Snowbowl":154.43,"Top of the lifts":155.57},"profile":[[0.0,2473],[0.63,1467],[1.26,1295],[1.87,1248],[2.47,1222],[3.07,1199],[3.67,1178],[4.28,1157],[4.89,1139],[5.51,1123],[6.12,1111],[6.74,1100],[7.35,1098],[7.96,1107],[8.58,1101],[9.2,1082],[9.81,1079],[10.43,1083],[11.03,1089],[11.64,1095],[12.25,1103],[12.86,1110],[13.46,1117],[14.07,1126],[14.68,1135],[15.3,1140],[15.91,1145],[16.52,1147],[17.13,1150],[17.74,1158],[18.35,1171],[18.96,1184],[19.57,1195],[20.18,1206],[20.79,1221],[21.39,1237],[22.0,1250],[22.61,1265],[23.21,1283],[23.82,1297],[24.42,1306],[25.02,1315],[25.62,1326],[26.23,1339],[26.83,1354],[27.43,1370],[28.03,1381],[28.66,1389],[29.28,1399],[29.9,1410],[30.52,1428],[31.13,1450],[31.73,1469],[32.34,1486],[32.94,1505],[33.55,1528],[34.16,1556],[34.76,1583],[35.37,1609],[35.97,1640],[36.58,1670],[37.18,1698],[37.79,1756],[38.39,1828],[39.0,1825],[39.6,1779],[40.21,1793],[40.82,1829],[41.42,1882],[42.03,1937],[42.64,1983],[43.25,2032],[43.86,2064],[44.47,2052],[45.08,2038],[45.69,2067],[46.3,2119],[46.92,2201],[47.53,2278],[48.14,2275],[48.75,2202],[49.36,2099],[49.97,2020],[50.58,1981],[51.18,1956],[51.79,1959],[52.4,1992],[53.0,2009],[53.61,2013],[54.22,2028],[54.82,2036],[55.43,2027],[56.03,2050],[56.64,2101],[57.24,2149],[57.84,2220],[58.45,2426],[59.05,2716],[59.65,3007],[60.26,3184],[60.86,3225],[61.46,3260],[62.06,3322],[62.67,3373],[63.27,3378],[63.87,3344],[64.47,3349],[65.08,3346],[65.68,3276],[66.28,3278],[66.89,3325],[67.49,3304],[68.09,3333],[68.69,3396],[69.29,3479],[69.9,3572],[70.5,3695],[71.1,3792],[71.7,3789],[72.3,3753],[72.91,3745],[73.51,3754],[74.12,3749],[74.72,3733],[75.33,3709],[75.94,3696],[76.54,3722],[77.15,3753],[77.76,3767],[78.37,3776],[78.97,3780],[79.58,3808],[80.19,3872],[80.8,3951],[81.41,4042],[82.02,4122],[82.62,4154],[83.23,4189],[83.84,4322],[84.45,4524],[85.06,4654],[85.66,4649],[86.26,4655],[86.87,4669],[87.47,4659],[88.07,4636],[88.68,4682],[89.28,4775],[89.89,4848],[90.49,4842],[91.1,4717],[91.7,4328],[92.31,3923],[92.91,3699],[93.52,3533],[94.12,3399],[94.73,3290],[95.33,3194],[95.95,3135],[96.57,3102],[97.19,3119],[97.81,3148],[98.42,3159],[99.02,3183],[99.62,3223],[100.23,3248],[100.83,3273],[101.43,3324],[102.04,3342],[102.64,3342],[103.25,3443],[103.85,3601],[104.46,3649],[105.06,3591],[105.66,3607],[106.27,3687],[106.87,3789],[107.47,4024],[108.07,4367],[108.67,4616],[109.27,4716],[109.88,4772],[110.49,4826],[111.1,4671],[111.71,4370],[112.32,4438],[112.93,4852],[113.54,5081],[114.15,5160],[114.76,5185],[115.37,5230],[115.98,5301],[116.58,5256],[117.19,5101],[117.8,5081],[118.42,5307],[119.03,5683],[119.64,6179],[120.25,6514],[120.86,6462],[121.47,6402],[122.08,6475],[122.69,6515],[123.3,6498],[123.91,6501],[124.52,6512],[125.13,6556],[125.74,6629],[126.35,6666],[126.96,6730],[127.57,6815],[128.18,6915],[128.79,7051],[129.4,7206],[130.01,7267],[130.61,7182],[131.22,7091],[131.83,7126],[132.43,7166],[133.04,7117],[133.65,7023],[134.25,6925],[134.86,6871],[135.47,6826],[136.08,6794],[136.7,6798],[137.31,6848],[137.92,6904],[138.53,6951],[139.14,6993],[139.77,7010],[140.4,7001],[141.03,6984],[141.64,6957],[142.24,6926],[142.84,6907],[143.44,6908],[144.05,6940],[144.66,7084],[145.27,7245],[145.89,7289],[146.51,7245],[147.13,7205],[147.74,7252],[148.35,7323],[148.95,7359],[149.56,7384],[150.18,7420],[150.8,7500],[151.43,7765],[152.03,8138],[152.64,8495],[153.27,8850],[153.91,9140],[154.43,9562],[154.56,9663],[154.68,9821],[154.81,10039],[154.94,10203],[155.07,10389],[155.19,10679],[155.32,10923],[155.45,11199],[155.57,11500]],"far":[[0.0,1274],[0.95,1417],[1.87,1197],[2.77,1161],[3.67,1161],[4.58,1182],[5.51,1124],[6.43,1123],[7.35,0],[8.27,0],[9.2,0],[10.12,0],[11.03,1052],[11.94,1064],[12.86,1065],[13.77,1070],[14.68,1079],[15.6,1086],[16.52,1081],[17.44,1386],[18.35,1563],[19.26,1661],[20.18,1704],[21.09,1739],[22.0,1781],[22.91,1827],[23.82,1445],[24.72,1405],[25.62,1398],[26.53,1386],[27.43,1383],[28.35,1464],[29.28,1605],[30.21,1578],[31.13,1412],[32.04,1823],[32.94,1570],[33.85,1688],[34.76,1562],[35.67,1599],[36.58,1953],[37.49,2048],[38.39,1847],[39.3,1923],[40.21,1945],[41.12,2256],[42.03,2324],[42.95,2460],[43.86,2501],[44.78,2593],[45.69,2634],[46.61,2692],[47.53,2709],[48.44,2801],[49.36,3209],[50.27,3806],[51.18,3046],[52.09,3478],[53.0,3272],[53.91,3922],[54.82,3655],[55.73,4886],[56.64,5173],[57.54,5454],[58.45,5789],[59.35,6671],[60.26,6898],[61.16,6898],[62.06,6118],[62.97,6682],[63.87,6456],[64.78,6835],[65.68,6372],[66.58,5853],[67.49,6597],[68.39,6619],[69.29,6291],[70.2,5672],[71.1,5585],[72.0,5456],[72.91,6167],[73.81,7274],[74.72,6942],[75.63,7028],[76.54,6690],[77.45,6393],[78.37,6373],[79.28,5821],[80.19,5251],[81.1,5316],[82.02,4962],[82.93,5010],[83.84,5191],[84.76,5201],[85.66,5252],[86.57,5744],[87.47,5803],[88.38,6246],[89.28,7725],[90.19,6368],[91.1,5354],[92.01,5127],[92.91,5084],[93.82,4963],[94.73,4722],[95.64,7222],[96.57,6843],[97.5,7126],[98.42,6944],[99.32,5886],[100.23,5562],[101.13,5220],[102.04,4942],[102.94,4823],[103.85,4662],[104.76,4570],[105.66,4323],[106.57,4261],[107.47,4723],[108.37,4857],[109.27,5790],[110.19,5900],[111.1,5193],[112.02,5294],[112.93,5871],[113.84,5936],[114.76,5294],[115.67,5195],[116.58,5717],[117.5,5367],[118.42,5762],[119.33,6606],[120.25,5888],[121.17,6578],[122.08,6993],[123.0,6443],[123.91,6589],[124.83,6679],[125.74,6694],[126.66,6606],[127.57,6784],[128.48,6930],[129.4,6914],[130.31,7025],[131.22,6930],[132.13,7014],[133.04,7044],[133.95,7364],[134.86,7268],[135.78,7380],[136.7,7410],[137.61,7376],[138.53,7605],[139.46,7556],[140.4,7363],[141.34,7496],[142.24,7712],[143.14,8069],[144.05,7395],[144.97,7416],[145.89,7435],[146.82,7528],[147.74,7487],[148.65,7444],[149.56,7458],[150.49,7713],[151.43,7622],[152.33,8546],[153.27,8249],[154.22,9296],[155.21,8470],[156.21,8432],[156.52,8435]],"beyond":[[155.66,11675],[155.74,11866],[155.83,12053],[155.91,12142],[156.0,12314],[156.08,12165],[156.17,11884],[156.25,11635],[156.33,11354],[156.41,11178],[156.5,11058],[156.58,11023],[156.66,11003],[156.74,11025],[156.83,11143],[156.91,11152],[156.99,11132],[157.08,10900]],"skyline":{"wide":{"pts":[[0.0,0.4936],[0.0056,0.4817],[0.0111,0.4893],[0.0167,0.5123],[0.0222,0.5304],[0.0278,0.5397],[0.0333,0.5436],[0.0389,0.5446],[0.0444,0.5432],[0.05,0.5385],[0.0556,0.5283],[0.0611,0.5248],[0.0667,0.5287],[0.0722,0.5377],[0.0778,0.5496],[0.0833,0.5643],[0.0889,0.5804],[0.0944,0.6014],[0.1,0.6219],[0.1056,0.64],[0.1111,0.6543],[0.1167,0.664],[0.1222,0.668],[0.1278,0.666],[0.1333,0.6627],[0.1389,0.6621],[0.1444,0.6638],[0.15,0.6646],[0.1556,0.6627],[0.1611,0.6643],[0.1667,0.692],[0.1722,0.7226],[0.1778,0.7423],[0.1833,0.7558],[0.1889,0.7644],[0.1944,0.7712],[0.2,0.7688],[0.2056,0.7589],[0.2111,0.747],[0.2167,0.7315],[0.2222,0.7064],[0.2278,0.6675],[0.2333,0.6117],[0.2389,0.5579],[0.2444,0.5607],[0.25,0.5618],[0.2556,0.5683],[0.2611,0.5825],[0.2667,0.5923],[0.2722,0.5992],[0.2778,0.6047],[0.2833,0.6128],[0.2889,0.6226],[0.2944,0.6311],[0.3,0.6377],[0.3056,0.6467],[0.3111,0.6571],[0.3167,0.6647],[0.3222,0.6653],[0.3278,0.6747],[0.3333,0.691],[0.3389,0.7084],[0.3444,0.7262],[0.35,0.7443],[0.3556,0.7616],[0.3611,0.7774],[0.3667,0.7942],[0.3722,0.813],[0.3778,0.832],[0.3833,0.848],[0.3889,0.8627],[0.3944,0.8732],[0.4,0.883],[0.4056,0.8931],[0.4111,0.904],[0.4167,0.916],[0.4222,0.929],[0.4278,0.9421],[0.4333,0.9559],[0.4389,0.9704],[0.4444,0.9859],[0.45,0.9958],[0.4556,0.9961],[0.4611,0.9923],[0.4667,0.9882],[0.4722,0.9774],[0.4778,0.9668],[0.4833,0.9571],[0.4889,0.9476],[0.4944,0.9391],[0.5,0.9322],[0.5056,0.9269],[0.5111,0.9239],[0.5167,0.922],[0.5222,0.9174],[0.5278,0.9058],[0.5333,0.8929],[0.5389,0.8833],[0.5444,0.8772],[0.55,0.8676],[0.5556,0.8519],[0.5611,0.8349],[0.5667,0.8196],[0.5722,0.8035],[0.5778,0.7876],[0.5833,0.7696],[0.5889,0.7503],[0.5944,0.7312],[0.6,0.7138],[0.6056,0.6972],[0.6111,0.6846],[0.6167,0.6956],[0.6222,0.7021],[0.6278,0.7048],[0.6333,0.7122],[0.6389,0.7202],[0.6444,0.724],[0.65,0.7249],[0.6556,0.7202],[0.6611,0.7157],[0.6667,0.7129],[0.6722,0.7103],[0.6778,0.701],[0.6833,0.684],[0.6889,0.6664],[0.6944,0.663],[0.7,0.6598],[0.7056,0.6561],[0.7111,0.6478],[0.7167,0.6408],[0.7222,0.6306],[0.7278,0.6179],[0.7333,0.6091],[0.7389,0.5989],[0.7444,0.5916],[0.75,0.5855],[0.7556,0.5803],[0.7611,0.5731],[0.7667,0.5624],[0.7722,0.5499],[0.7778,0.538],[0.7833,0.5281],[0.7889,0.5205],[0.7944,0.5138],[0.8,0.5071],[0.8056,0.5008],[0.8111,0.4929],[0.8167,0.4825],[0.8222,0.4721],[0.8278,0.4635],[0.8333,0.4543],[0.8389,0.4447],[0.8444,0.4352],[0.85,0.426],[0.8556,0.4176],[0.8611,0.4086],[0.8667,0.401],[0.8722,0.3921],[0.8778,0.3816],[0.8833,0.3713],[0.8889,0.3642],[0.8944,0.3642],[0.9,0.3633],[0.9056,0.3614],[0.9111,0.3593],[0.9167,0.358],[0.9222,0.3582],[0.9278,0.36],[0.9333,0.3627],[0.9389,0.3654],[0.9444,0.3671],[0.95,0.3683],[0.9556,0.3691],[0.9611,0.3696],[0.9667,0.3695],[0.9722,0.3685],[0.9778,0.3672],[0.9833,0.3666],[0.9889,0.3663],[0.9944,0.3659],[1.0,0.3656]],"zmax":0.9961},"tall":{"pts":[[0.0,0.5496],[0.0103,0.5527],[0.0205,0.5536],[0.0308,0.5583],[0.041,0.5707],[0.0513,0.582],[0.0615,0.5895],[0.0718,0.5954],[0.0821,0.6],[0.0923,0.6084],[0.1026,0.6172],[0.1128,0.625],[0.1231,0.6311],[0.1333,0.6394],[0.1436,0.6494],[0.1538,0.6574],[0.1641,0.6598],[0.1744,0.6664],[0.1846,0.6807],[0.1949,0.6962],[0.2051,0.7124],[0.2154,0.729],[0.2256,0.7458],[0.2359,0.7616],[0.2462,0.7761],[0.2564,0.7912],[0.2667,0.8083],[0.2769,0.8258],[0.2872,0.8417],[0.2974,0.8557],[0.3077,0.868],[0.3179,0.8765],[0.3282,0.8861],[0.3385,0.8953],[0.3487,0.9056],[0.359,0.9171],[0.3692,0.9292],[0.3795,0.941],[0.3897,0.9535],[0.4,0.9669],[0.4103,0.9809],[0.4205,0.992],[0.4308,0.996],[0.441,0.9949],[0.4513,0.9916],[0.4615,0.9861],[0.4718,0.9752],[0.4821,0.9668],[0.4923,0.9579],[0.5026,0.9492],[0.5128,0.9414],[0.5231,0.9349],[0.5333,0.9297],[0.5436,0.9262],[0.5538,0.9241],[0.5641,0.9219],[0.5744,0.9164],[0.5846,0.9027],[0.5949,0.8915],[0.6051,0.8834],[0.6154,0.8773],[0.6256,0.8684],[0.6359,0.854],[0.6462,0.8373],[0.6564,0.8232],[0.6667,0.8088],[0.6769,0.7941],[0.6872,0.7783],[0.6974,0.7609],[0.7077,0.7432],[0.7179,0.7262],[0.7282,0.7104],[0.7385,0.695],[0.7487,0.6913],[0.759,0.7025],[0.7692,0.709],[0.7795,0.7117],[0.7897,0.7173],[0.8,0.7251],[0.8103,0.7291],[0.8205,0.7327],[0.8308,0.7314],[0.841,0.7272],[0.8513,0.7233],[0.8615,0.7214],[0.8718,0.7189],[0.8821,0.7101],[0.8923,0.695],[0.9026,0.6789],[0.9128,0.6722],[0.9231,0.67],[0.9333,0.668],[0.9436,0.6626],[0.9538,0.6545],[0.9641,0.6487],[0.9744,0.6385],[0.9846,0.6279],[0.9949,0.6195]],"zmax":0.996}}};
  if(!DATA||!DATA.profile)return {live:false,data:DATA,layout:()=>null,handles:()=>null};
  const lim=x=>Math.max(0,Math.min(1,x)),sm=x=>(x=lim(x),x*x*(3-2*x)),mix=(a,b,t)=>a+(b-a)*t;
  // the route's own pigment: copper in the desert, gold at the summit
  const PAL=[[150,52,22],[178,70,28],[200,94,32],[216,122,36],[228,150,46],[236,172,62]];
  const ramp=t=>{t=lim(t)*5;const i=Math.min(4,Math.floor(t)),f=t-i;return [0,1,2].map(k=>mix(PAL[i][k],PAL[i+1][k],f))};
  const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const INK='43,28,20';   // dark ink on light glass
  const OPAL=['#57c4c0','#b9e6c9','#f6c65b','#f9a66b','#f2785c','#ef6f8e'];
  const rgba=(c,a)=>`rgba(${c.map(Math.round).join(',')},${a})`;
  const nOf=ft=>lim((ft-1000)/11600);
  const KN=['Phoenix','Glendale','Black Canyon City','Sunset Point','Camp Verde','Munds Park','Flagstaff','Snowbowl','Top of the lifts'];
  const LEAVE=5;   // gone a fifth of the way out (p 1.33), as the portrait comes up
  // The six life zones a climb from Phoenix up this mountain crosses, after C. Hart Merriam, who drew these peaks as a
  // coloured profile in 1889. top: about where each gives way to the next, in feet (never shown: real zones finger into
  // each other). rock: the pigments its strata are laid in; bar and ink: its color and its name on the scale
  const ZONES=[
    {name:'SAGUARO',top:3750,rock:['#c9673f','#e59a62','#d97a4a','#f0c08a','#b95632','#e7a873','#d4703f'],bar:'#cf6c40',ink:'#7d3316'},
    {name:'JUNIPER',top:7000,rock:['#d9bd66','#b9b068','#ecd894','#96a468','#cfae54','#e4c97a','#a9ab6a'],bar:'#c9ad52',ink:'#5c4c0e'},
    {name:'PONDEROSA',top:8250,rock:['#86ad5c','#a9c777','#6d984f','#c2d68f','#78a256','#95b868'],bar:'#7aa552',ink:'#33531f'},
    {name:'FIR',top:9500,rock:['#2f7d5e','#4c9c78','#276b51','#6fb693','#3a8a69'],bar:'#2f7d5e',ink:'#164a37'},
    {name:'SPRUCE',top:11500,rock:['#2f98a0','#58b6b8','#27858f','#7fcac6','#43a9ad'],bar:'#2f98a0',ink:'#0d4a55'},
    {name:'TUNDRA',top:13000,rock:['#fffdf8','#ffffff','#eaf6f5','#fffefb','#bfe3e6','#fffdf8','#dff0f1'],bar:'#ffffff',ink:'#1c4f5f'}];
  const MONO='"Martian Mono",ui-monospace,monospace';
  let geo=null,last={small:null,handles:null},cache=null,scale=0;
  const sizes=new Map();   // the last few sizes asked for
  // canvas text doesn't wait for its font: measure and paint the stamps and the scale again once it is in
  const again=()=>{if(geo)geo.labels=labels(geo,geo.placed||[]);if(cache)cache.back=null;bare=null;soon()};
  /* The land's way onto the page. ask() sends the order to a worker, which hands it back as a few bitmaps; place() lays
     those on the map's layer one at a time, then draws the road over them. Nobody waits for it: a visitor who is already
     here sees the sky, the road and the stamps (bare), and the land fades in under the road when it arrives.
     Without a worker the same painter runs here, a few milliseconds at a time. */
  let want=null,bare=null,landed=0,seen=0,lastDraw=null;
  const TILES=8,idle=fn=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:300}):setTimeout(fn,16);
  const soonest=fn=>seen&&performance.now()-seen<400?requestAnimationFrame(()=>fn()):idle(fn);   // someone is looking at the map
  function ask(){
    if(cache||!geo||!geo.labels||!scale||want&&want.g===geo&&want.d===scale)return;
    const w=want={g:geo,d:scale},o=order(geo);
    const here=()=>{   // no worker: in slices
      if(want!==w)return;const it=LAND(ZONES,OPAL,(a,b)=>{const c=document.createElement('canvas');c.width=a;c.height=b;return c})(o.g,w.d,o.shape,o.end);
      const go=deadline=>{if(want!==w)return;const left=deadline&&deadline.timeRemaining?deadline.timeRemaining()-2:5,until=performance.now()+Math.max(2,Math.min(6,left));
        let r;do r=it.next();while(!r.done&&performance.now()<until);
        if(!r.done)return soonest(go);const c=r.value,h=Math.ceil(c.height/TILES);place(w,Array.from({length:TILES},(_,i)=>({img:c,sy:i*h,y:i*h,h:Math.min(h,c.height-i*h)})))};
      soonest(go)};
    let url='',hand=null;
    try{
      if(!window.Worker||!window.OffscreenCanvas||!OffscreenCanvas.prototype.transferToImageBitmap)throw 0;
      // a server's page loads the painter as a file of its own (build.py writes pigment-land.js from these very lines), so a
      // strict content policy can stay as it is; a page opened from disk may not, and makes one from this source
      if(/^http/.test(location.protocol))url='pigment-land.js';
      else url=URL.createObjectURL(new Blob([`const LAND=${LAND};/*HAND>*/onmessage=e=>{const m=e.data,it=LAND(m.zones,m.opal,(w,h)=>new OffscreenCanvas(w,h))(m.g,m.d,m.shape,m.end);
        let r;do r=it.next();while(!r.done);const c=r.value,n=m.tiles,h=Math.ceil(c.height/n),out=[];
        for(let i=0;i<n;i++){const y=i*h,k=Math.min(h,c.height-y),t=new OffscreenCanvas(c.width,k);t.getContext('2d',{willReadFrequently:true}).drawImage(c,0,-y);out.push({img:t.transferToImageBitmap(),sy:0,y,h:k})}
        postMessage(out,out.map(t=>t.img))}/*<HAND*/`],{type:'text/javascript'}));
      hand=new Worker(url);const done=()=>{hand.terminate();URL.revokeObjectURL(url)};
      hand.onmessage=e=>{done();if(want===w)place(w,e.data)};
      hand.onerror=e=>{e.preventDefault&&e.preventDefault();done();here()};
      hand.postMessage({...o,d:w.d,zones:ZONES,opal:OPAL,tiles:TILES});
    }catch(e){if(url)URL.revokeObjectURL(url);here()}
  }
  function place(w,tiles){
    const [fore,f]=sheet(w.g,w.d);let i=0,back=null;
    const go=()=>{
      if(want!==w||w.g!==geo)return;
      if(i<tiles.length){const t=tiles[i++];if(t.h>0){f.save();f.setTransform(1,0,0,1,0,0);f.drawImage(t.img,0,t.sy,fore.width,t.h,0,t.y,fore.width,t.h);f.restore()}if(t.img.close)t.img.close();return soonest(go)}
      if(!back){back=behind(w.g,w.d);f.clearRect(0,order(w.g).end-.5,w.g.W,60);road(w.g,f);return soonest(go)}
      cache={back,fore,d:w.d};want=null;landed=bare&&!matchMedia('(prefers-reduced-motion: reduce)').matches?performance.now():0;if(!landed)bare=null;arrive()};
    soonest(go);
  }
  function arrive(){   // the page only redraws when something moves, so the arrival draws itself
    if(!lastDraw||performance.now()-seen>1500&&!landed&&!(typeof Passage!=='undefined'&&Math.abs(Passage.read()-1)<.45))return;   // a slow painter still finds its reader, who may be standing still
    const n=lastDraw.n;requestAnimationFrame(()=>{const L=lastDraw;if(L.n===n&&L.ctx.canvas.width===Math.round(L.w*L.d)){const c=L.ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);c.setTransform(L.d,0,0,L.d,0,0);api.draw(c,L.w,L.h,L.t,L.phase,L.departure)}
      if(bare)arrive()});
  }
  let due=0;
  function soon(){if(due)return;due=1;
    const wait=()=>setTimeout(()=>{due=0;idle(()=>{ask();if(cache&&!cache.back)cache.back=behind(geo,cache.d)})},2050);
    // after the black has lifted (html.opened), never while it lifts
    const root=document.documentElement;if(root.classList.contains('opened'))return wait();
    let done=0;const start=()=>{if(done)return;done=1;watch.disconnect();wait()};
    const watch=new MutationObserver(()=>{if(root.classList.contains('opened'))start()});
    watch.observe(root,{attributes:true,attributeFilter:['class']});setTimeout(start,8000)}
  if(document.fonts)document.fonts.load('400 11px "Martian Mono"','FT 0123').then(again,()=>{});

  /* ---------- the geometry ---------- */
  function cssPx(v,el,fallback){   // resolve a CSS length (with var()) to px, on a probe element
    const p=document.createElement('div');p.style.cssText='position:absolute;visibility:hidden;width:'+v;(el||document.body).append(p);
    const x=p.getBoundingClientRect().width;p.remove();return x||fallback;
  }
  function frame(W,H,small){
        const edge=cssPx('var(--p7-edge,var(--route-edge))',document.body,small?21:91),top=cssPx('var(--p7-top,var(--route-top))',document.body,small?.48*H:180);
    // the bar's own height, and the tallest chip: Starship hangs between them and orbit
    const bar=document.querySelector('.mast'),under=bar?bar.offsetTop+bar.offsetHeight+3:0,ship=document.querySelectorAll('.stops a')[4],tall=ship?measure(ship,small).h:44;
    // band: the rows the chips and stamps may use, between the bar and the pill (or, on a phone, the words)
    const low=!small&&H<525;
    return small
      ?{L:edge,R:W-edge,yb:top*.84,hp:top*.84-Math.max(70,under)-tall-18,hump:.12,k:[.19,.31,.42,.465,.56,.67,.75,.86,.935],band:[Math.max(70,under),top-34],edge,top,low,rise:tall+15}
      :{L:edge,R:low?W-edge-34:W-edge-104,yb:H*(low?.74:.80),hp:H*(low?.52:.62),hump:.11,k:low?[.15,.27,.38,.425,.55,.69,.78,.875,.935]:[.155,.285,.405,.455,.57,.70,.785,.875,.935],
        band:low?[Math.max(52,under),H-66]:[Math.max(92,under),Math.min(H-100,H*.889)],edge,top,low,rise:tall+15};
  }
  function build(W,H,small){
    const k=W+'x'+H+(small?'s':'');if(sizes.has(k))return sizes.get(k);
    const G=frame(W,H,small),S=DATA.skyline[small?'tall':'wide'],st=DATA.stations;
    const skFt=z=>DATA.foot+z/S.zmax*(DATA.camel-DATA.foot);
    const fy=ft=>G.yb-(ft-600)/12400*G.hp,X=f=>G.L+(G.R-G.L)*f;
    const humpEnd=skFt(S.pts.at(-1)[1]);
    const join=DATA.profile.find(([m,f])=>m>.4&&f<=humpEnd)[0];
    const knots=[[join,G.hump],...KN.map((n,i)=>[st[n],G.k[i]]),[DATA.beyond.at(-1)[0],1]];
    const fx=mi=>{for(let i=1;i<knots.length;i++)if(mi<=knots[i][0]||i===knots.length-1){const a=knots[i-1],b=knots[i];return mix(a[1],b[1],(mi-a[0])/(b[0]-a[0]))}};
    const line=[...S.pts.map(([s,z])=>({x:X(s*G.hump),y:fy(skFt(z)),ft:skFt(z),hump:1})),
      ...DATA.profile.filter(([m])=>m>join).map(([m,f])=>{f=mix(humpEnd,f,sm((m-join)/4));return {x:X(fx(m)),y:fy(f),ft:f,mi:m}})];
    line.forEach(p=>p.n=nOf(p.ft));
    const beyond=DATA.beyond.map(([m,f])=>({x:X(fx(m)),y:fy(f),ft:f,n:nOf(f),mi:m}));
    const at=mi=>line.findIndex(p=>p.mi>=mi);
    const above=(ft,after)=>line.findIndex(p=>p.mi>after&&p.ft>=ft);
    const iStory=at(st.Phoenix),iShelter=at(st.Glendale),iCopilot=above(3000,st.Phoenix),iLab=at(st.Flagstaff),iPines=above(6500,st['Camp Verde']);
    const humpTop=line.reduce((a,p,i)=>p.hump&&p.ft>line[a].ft?i:a,0);
    const lab=line[iLab],orbit={x:lab.x,y:Math.max(G.band[0]+G.rise,small?0:fy(12900))};
    const far=(()=>{const src=DATA.far.filter(([m])=>m>join&&m<112),avg=src.map((_,i)=>{const w=src.slice(Math.max(0,i-11),i+12);return w.reduce((a,b)=>a+b[1],0)/w.length});
      return src.map(([m],i)=>{const e=sm(Math.min(1,i/34,(src.length-1-i)/20));return {x:X(fx(m)),y:fy(mix(1300,Math.max(avg[i],1100),e))}})})();
    const geo={W,H,small,G,paths:{},fy,line,beyond,land:[...line,...beyond],far,orbit,idx:{story:iStory,shelter:iShelter,copilot:iCopilot,lab:iLab,pines:iPines,humpTop},hump:S.pts.length};
    geo.stops=[line[iStory],line[iShelter],line[iCopilot],lab,orbit].map(p=>[p.x,p.y]);
    geo.handles=fit(geo,W,H);
    // the scale: the six names down the right margin, each at the middle of its band (a phone has none)
    geo.scale=small||G.low?[]:ZONES.map((z,i)=>{const y0=fy(i?ZONES[i-1].top:1000),y1=fy(Math.min(z.top,12633)),y=(y0+y1)/2;
      return {...z,lo:i?ZONES[i-1].top:1000,y,y0,y1,l:W-G.edge-80,r:W-G.edge,t:y-7,b:y+7}});
    if(sizes.size>5)sizes.clear();
    sizes.set(k,geo);return geo;
  }
  // least-squares cubic Bezier through the profile between two stops, ends fixed
  function fit(g,W,H){
    const L=g.line,ids=[g.idx.story,g.idx.shelter,g.idx.copilot,g.idx.lab],out=[];
    for(let s=0;s<3;s++){
      const seg=L.slice(ids[s],ids[s+1]+1),P0=seg[0],P3=seg.at(-1);
      const d=[0];for(let i=1;i<seg.length;i++)d.push(d[i-1]+Math.hypot(seg[i].x-seg[i-1].x,seg[i].y-seg[i-1].y));
      let a11=0,a12=0,a22=0,cx1=0,cy1=0,cx2=0,cy2=0;
      seg.forEach((q,i)=>{const t=d[i]/d.at(-1),u=1-t,b0=u*u*u,b1=3*t*u*u,b2=3*t*t*u,b3=t*t*t;
        const rx=q.x-b0*P0.x-b3*P3.x,ry=q.y-b0*P0.y-b3*P3.y;
        a11+=b1*b1;a12+=b1*b2;a22+=b2*b2;cx1+=b1*rx;cy1+=b1*ry;cx2+=b2*rx;cy2+=b2*ry});
      const det=a11*a22-a12*a12||1;
      const c1=[(cx1*a22-cx2*a12)/det,(cy1*a22-cy2*a12)/det],c2=[(a11*cx2-a12*cx1)/det,(a11*cy2-a12*cy1)/det];
      out.push([c1[0]/W,c1[1]/H,c2[0]/W,c2[1]/H]);
    }
    const lab=g.line[g.idx.lab],o=g.orbit;
    out.push([lab.x/W,mix(lab.y,o.y,1/3)/H,o.x/W,mix(lab.y,o.y,2/3)/H]);
    return out;
  }

  /* ---------- chips: outside the curve, 16 px clear of the line, a 10 px or longer hairline leader ---------- */
  const hit=(a,b,m=0)=>a.l<b.r+m&&a.r>b.l-m&&a.t<b.b+m&&a.b>b.t-m;
  function lineTop(g,l,r){let y=1e9;for(const p of g.land)if(p.x>=l&&p.x<=r)y=Math.min(y,p.y);return y}
  function lineLow(g,l,r){let y=-1e9;for(const p of g.land)if(p.x>=l&&p.x<=r)y=Math.max(y,p.y);return y}
  function measure(el,small){
    const cs=getComputedStyle(el),c=measure.c||(measure.c=document.createElement('canvas').getContext('2d'));
    c.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
    const fs=parseFloat(cs.fontSize)||15,icon=cs.display!=='none'&&el.querySelector('svg')&&getComputedStyle(el.querySelector('svg')).display!=='none';
    const w=el.offsetWidth||c.measureText(el.textContent.trim()).width+fs*(small?1.7:2.44)+(icon?fs*1.55:0)+2;
    const h=el.offsetHeight||Math.max(parseFloat(cs.minHeight)||0,fs*2.4);
    return {w,h};
  }
  function avoidRects(g){
    const {W,H,small,G}=g,out=[{l:0,r:W,t:0,b:G.band[0]-6}];
    if(!small){   // the words: their laid-out size (offset sizes ignore the reveal's transforms)
      const box=document.querySelector('#passages .routeMap .legend'),h2=box&&box.querySelector('h2'),p=box&&box.querySelector('p');
      const fs=h2?parseFloat(getComputedStyle(h2).fontSize):86,tall=(box&&box.offsetHeight)||fs*2.6;
      out.push({l:0,r:G.edge+fs*5.3+10,t:G.top-14,b:G.top+(h2&&h2.offsetHeight?h2.offsetTop+h2.offsetHeight:fs*2.6)+6});
      if(p&&p.offsetWidth){const t=document.createRange();t.selectNodeContents(p);out.push({l:0,r:G.edge+Math.min(p.offsetWidth,t.getBoundingClientRect().width||1e4)+12,t:G.top,b:G.top+tall+8})}
    }
    return out;
  }
  function chips(g){
    const pins=Array.from(document.querySelectorAll('.stops a'));if(pins.length<5)return [];
    const {W,small,G,line}=g,placed=[],leads=[],avoid=avoidRects(g),bottom=G.band[1];
    const order=[['story',g.idx.story,'above'],['shelter',g.idx.shelter,'above'],['copilot',g.idx.copilot,'above'],['lab',g.idx.lab,'below'],['ship',-1,'above']];
    const size=pins.slice(0,5).map(el=>measure(el,small));
    const need=small?0:Math.max(0,(size[0].w+size[1].w)/2+12-(line[g.idx.shelter].x-line[g.idx.story].x));
    order.forEach(([name,i,side],n)=>{
      const el=pins[n],p=i<0?g.orbit:line[i],{w,h}=size[n];
      const want=name==='story'?-need/2:name==='shelter'?need/2:small&&name==='ship'?-w:0;   // where this chip would lean
      let best=null;
      for(let dx=0;dx<=w/2-(small||G.low?12:18);dx+=3)for(const sg of dx?[-1,1]:[1])for(const sd of [side,side==='above'?'below':'above']){
        const l=p.x-w/2+sg*dx;if(l<G.edge-6||l+w>W-G.edge+6)continue;
        let t,b;
        if(name==='ship'){b=p.y-14;t=b-h}
        else if(sd==='above'){b=Math.min(p.y-16,lineTop(g,l-16,l+w+16)-16);t=b-h}
        else {t=Math.max(p.y+16,lineLow(g,l-16,l+w+16)+16);b=t+h}
        for(let k=0;k<8;k++){const r={l,r:l+w,t,b},o=placed.find(q=>hit(r,q,8));if(!o)break;
          if(sd==='above'){b=o.t-8;t=b-h}else{t=o.b+8;b=t+h}}
        const r={l,r:l+w,t,b};
        const ld={l:p.x-1,r:p.x+1,t:sd==='above'?b:p.y,b:sd==='above'?p.y:t};   // its leader must not cross a chip, nor a chip a leader
        if(r.t<G.band[0]||r.b>bottom||avoid.some(a=>hit(r,a,4))||placed.some(q=>hit(r,q,8))||leads.some(q=>hit(r,q,small?3:6))||placed.some(q=>hit(ld,q,small?3:2)))continue;
        if(small&&n<2&&sd==='above'&&r.l<g.stops[n+1][0]+4&&r.r>g.stops[n+1][0]-4)continue;   // a phone stacks its chips as stairs: leave room for the next leader
        if(name==='lab'&&r.l<p.x+2&&r.r>p.x-2&&sd==='above')continue;   // the dotted climb to orbit rises through here
        const lead=sd==='above'?p.y-b:t-p.y,score=lead+Math.abs(sg*dx-want)*1.2+(sd===side?0:140);
        if(!best||score<best.score)best={...r,score,sd,lead,rx:sg*dx};
      }
      if(!best){best={l:p.x-w/2,r:p.x+w/2,t:p.y-20-h,b:p.y-20,sd:'above',lead:20,rx:0,lost:1}}
      placed.push(best);leads.push({l:p.x-1,r:p.x+1,t:best.sd==='above'?best.b:p.y,b:best.sd==='above'?p.y:best.t});
      el.style.setProperty('--route-rx',best.rx.toFixed(1)+'px');
      el.style.setProperty('--route-ry',best.lead.toFixed(1)+'px');
      el.classList.toggle('routeBelow',best.sd==='below');
      el.classList.toggle('routeLost',!!best.lost);
      el.classList.toggle('routeShip',name==='ship');
    });
    return placed;
  }

  /* ---------- labels: the chapter stamps, on the ground side, 10 px clear ---------- */
  function labels(g,placed){
    const {W,small,G,line}=g,I=g.idx,fs=11,taken=[...placed,...avoidRects(g)],out=[],o=g.orbit,lab=line[I.lab];
    const c=measure.c||(measure.c=document.createElement('canvas').getContext('2d'));
    c.font=`400 ${fs}px ${MONO}`;if('letterSpacing' in c)c.letterSpacing=(fs*.1).toFixed(2)+'px';
    // ORBIT, beside the dotted climb: on its usual side just under the pin, or further down the climb, clear of the chips
    const west=small||G.low,ow=c.measureText('ORBIT').width,first=o.y+(small?18:22);let orb=null;
    taken.push(...g.scale.map(z=>({l:z.l-16,r:z.r,t:z.t,b:z.b})));
    for(let y=first;y<lab.y-18&&!orb;y+=3)for(const left of west?[true,false]:[false,true]){
      const l=left?o.x-12-ow:o.x+14,r={l,r:l+ow,t:y-fs*.7,b:y+fs*.7};
      if(r.l<6||r.r>W-6||placed.some(q=>hit(r,q,8))||lineHits(g,r,10))continue;orb={...r,y,left};break}
    g.orb=orb;taken.push({l:o.x-6,r:o.x+6,t:o.y-8,b:lab.y});if(orb)taken.push(orb);
    const list=small
      ?[[I.humpTop,'CAMELBACK','2,704 FT'],[line.length-1,'SNOWBOWL','11,500 FT','summit']]
      :[[I.humpTop,'CAMELBACK','2,704 FT'],[I.story,'PHOENIX','1,100 FT'],[I.shelter,'GLENDALE','1,150 FT'],[I.copilot,'NORTH OF PHOENIX','3,000 FT'],
        [I.pines,'INTO THE PINES','6,500 FT'],[I.lab,'FLAGSTAFF','7,000 FT'],[line.length-1,'SNOWBOWL, FLAGSTAFF','11,500 FT','summit']];
    for(let [i,a,b,kind] of list){
      const p=line[i];
      let w=Math.max(c.measureText(a).width,c.measureText(b).width),best=null;const h=fs*2.9;
      if(kind==='summit')for(const name of small?[a]:[a,'SNOWBOWL']){
        const u=Math.max(c.measureText(name).width,c.measureText(b).width);
        // the mountain goes on up beside the last stop: its name stands to the left of it, or else over the top
        const peak=Math.min(p.y,...g.beyond.map(q=>q.y)),west=[];for(let up=14;up>=-10;up-=4)for(let dx=10;dx<=64;dx+=6)west.push(['over',p.x-u-dx,p.y-h-up]);
        const cands=small?[8,14,20,26,32,38].flatMap(up=>[8,14,20,28].map(in_=>['over',W-in_-u,Math.min(p.y,peak)-h-up])):[...[0,12,24,36].filter(d=>d<u/2).map(d=>['over',p.x-u/2+d,p.y-h-14]),['right',p.x+22,p.y-h/2],...west,...[0,-10,10,-22,22].map(d=>['over',p.x-u/2+d,peak-h-10])];
        for(const [sd,l,t] of cands){const r={l,r:l+u,t,b:t+h};if(r.l<6||r.r>(small?W-6:W-G.edge)||taken.some(q=>hit(r,q,small?1:3))||(!small&&placed.some(q=>hit(r,q,12)))||lineHits(g,r,8))continue;best={...r,sd};a=name;w=u;break}
        if(best)break}
      if(kind!=='summit')for(let dx=0;dx<=w/2-6&&!best;dx+=4)for(const sg of dx?[-1,1]:[1]){
        const l=p.x-w/2+sg*dx;if(l<G.edge-8||l+w>W-8)continue;
        const clear=small||G.low?14:22,t=Math.max(p.y+clear,lineLow(g,l-8,l+w+8)+clear),r={l,r:l+w,t,b:t+h};
        if(r.b>G.band[1]+(G.low?0:26)||taken.some(q=>hit(r,q,6)))continue;
        best={...r,sd:'below'};break;
      }
      if(!best)continue;
      taken.push(best);out.push({...best,p,name:a,sub:b,fs});
    }
    return out;
  }
  function lineHits(g,r,m){for(const p of g.land)if(p.x>r.l-m&&p.x<r.r+m&&p.y>r.t-m&&p.y<r.b+m)return true;return false}

  /* ---------- the land: flowing sandstone, one family of pigments a zone ---------- */
  // Painting it takes a tenth to a third of a second, so it happens in a worker (see ask). This function is sent there
  // as its own source: it may use nothing from outside itself. make(w,h) gives it a canvas.
  const LAND=/*LAND>*/function(ZONES,OPAL,make){
  const lim=x=>Math.max(0,Math.min(1,x)),sm=x=>(x=lim(x),x*x*(3-2*x)),mix=(a,b,t)=>a+(b-a)*t;
  const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rgba=(c,a)=>`rgba(${c.map(Math.round).join(',')},${a})`;
  const hash=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
  const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=sm(x-i),v=sm(y-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)};
  function* tooth(){   // chalk: one tile of short slanted strokes, light over dark, that repeats without a seam
    if(tooth.c)return tooth.c;const N=256,c=make(N,N);const x=c.getContext('2d');x.lineCap='round';
    for(let i=0;i<900;i++){if(i%60===59)yield;const r=k=>hash(i,k),X=r(1)*N,Y=r(2)*N,len=4+r(3)*13,an=-.8+(r(4)-.5)*1.1,dx=Math.cos(an)*len,dy=Math.sin(an)*len,lit=r(5)>.5;
      x.strokeStyle=lit?`rgba(255,242,216,${.015+r(6)*.032})`:`rgba(104,44,20,${.012+r(6)*.024})`;x.lineWidth=1+r(7)*2.4;x.beginPath();
      for(const u of X+dx>N?[0,-N]:[0])for(const v of Y+dy<0?[0,N]:[0]){x.moveTo(X+u,Y+v);x.lineTo(X+u+dx,Y+v+dy)}x.stroke()}
    return tooth.c=c;
  }
  // Many thin layers, like The Wave: each is a level of height bent by a slow flow, so layers swell, pinch and arch under
  // the peaks but never cross. Their color drifts along them; near a zone's edge the two families interleave.
  // The tooth of the paper, as a tile: what a dry stick leaves of a stroke. The strokes go on a sheet of their own and the tooth is
  // pressed through all of them at once (drawing each one with the tile took thirty times as long).
  const STICK=['#963e20','#8c6a20','#527430','#1e624a','#206c82','#6ea6ba','#fff0d4'];   // each zone's shade, and the light
  function bite(d){
    const s=Math.max(1,Math.round(1.15*d)),M=88,N=M*s,c=make(N,N),x=c.getContext('2d'),im=x.createImageData(N,N),at=(i,j)=>hash(i%M+500,j%M+900);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=Math.floor(x/s),j=Math.floor(y/s),u=sm(x/s-i),v=sm(y/s-j);
      im.data[(y*N+x)*4+3]=255*sm((mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)*.72+hash(x,y+77)*.28-.24)/.46)}
    x.putImageData(im,0,0);return c;
  }
  function* strata(g,f,shape,end,d){
    const rubbed=make(Math.round(g.W*d),Math.round(g.H*d)),R=rubbed.getContext('2d',{willReadFrequently:true});R.setTransform(d,0,0,d,0,0);R.lineCap='round';
    const {small,G,W}=g,ft=y=>600+(G.yb-y)/G.hp*12400,perPx=12400/G.hp,st=small?4:6,x0=shape[0].x,x1=shape.at(-1).x,xs=[],L=[];
    for(let x=x0,k=1;;x+=st){const X=Math.min(x,x1);while(k<shape.length-1&&shape[k].x<X)k++;const a=shape[k-1],b=shape[k];
      xs.push(X);L.push(ft(mix(a.y,b.y,lim((X-a.x)/(b.x-a.x||1)))));if(X>=x1)break}
    const n=xs.length,box=(v,r)=>{const sum=[0];v.forEach((a,i)=>sum.push(sum[i]+a));return v.map((_,i)=>{const l=Math.max(0,i-r),h=Math.min(n-1,i+r);return (sum[h+1]-sum[l])/(h-l+1)})};
    const near=box(box(L,Math.round(26/st)),Math.round(20/st)),wide=box(box(L,Math.round(150/st)),Math.round(110/st));yield;
    const span=small?150:300;
    const level=e=>xs.map((x,i)=>e+((noise(x/span+e/9000+3,e/3100+5)-.5)*2300+(noise(x/(span*.36)+11,e/1900)-.5)*700)*(1-.62*sm((e-9000)/2600))+.42*(near[i]-wide[i])*Math.exp(-Math.abs(near[i]-e)/2600)*(1-sm((e-8200)/2400)));
    const y=h=>G.yb-(h-600)/12400*G.hp,tint=(a,b,t)=>rgba(hex(a).map((v,i)=>mix(v,hex(b)[i],t)),1);
    let e=ft(end)-900,low=level(e),k=0,was='';
    while(e<17000&&low.some((h,i)=>h<L[i]+40)){
      const r=j=>hash(k,j+7),vein=k%9===5,step=(vein?2:(small?3.4:4.2)+(small?3.4:6.4)*r(1))*perPx,mid=e+step/2;
      let z=0;while(z<5&&mid>ZONES[z].top)z++;
      const up=ZONES[z].top-mid,dn=z?mid-ZONES[z-1].top:1e9;
      if(up<420&&z<4&&r(2)>.5+up/840)z++;else if(dn<420&&z<5&&r(2)>.5+dn/840)z--;
      const rock=ZONES[z].rock;let c=rock[Math.floor(r(3)*rock.length)];if(c===was)c=rock[(rock.indexOf(c)+1)%rock.length];was=c;
      const high=level(e+step).map((h,i)=>Math.max(h+(noise(xs[i]/(small?9:13)+k*7.3,k*1.7)-.5)*(vein?.5:1.5)*perPx,low[i]+step*.22));   // Round 6: a drawn edge, not a cut one
      const gr=f.createLinearGradient(x0,0,x1,0),stops=vein?9:5;
      for(let i=0;i<=stops;i++)gr.addColorStop(i/stops,vein?tint(OPAL[(i+k)%6],c,z===5?.45:.3):tint(c,rock[Math.floor(hash(k*31+i,5)*rock.length)],.1+.5*hash(k*17+i,9)));
      f.fillStyle=gr;f.beginPath();
      for(let i=0;i<n;i++){const a=y(high[i]);i?f.lineTo(xs[i],a):f.moveTo(xs[i],a)}for(let i=n-1;i>=0;i--)f.lineTo(xs[i],y(low[i])+.7);f.closePath();f.fill();
      if(!vein){f.strokeStyle=r(5)>.45?'rgba(255,248,230,.34)':z===5?'rgba(79,160,176,.3)':`rgba(96,40,18,${z>2?.1:.18})`;f.lineWidth=.8;f.beginPath();   // its lip, in light or in shade
        for(let i=0;i<n;i++){const a=y(high[i]);i?f.lineTo(xs[i],a):f.moveTo(xs[i],a)}f.stroke()}
      if(!vein&&step/perPx>2.6){   // Round 6: rubbed on along itself, like the mountain in the opening. Light catches the top of a layer, shade gathers at its foot.
        const many=Math.round((x1-x0)/(small?26:32)*lim(step/perPx/7+.35)),run=small?40:78;
        for(let s=0;s<many;s++){
          const q=j=>hash(k*131+s,j+61),lit=q(1)>.46,at=lit?.56+.36*q(2):.06+.4*q(2),drift=(q(3)-.5)*.26,from=Math.floor(q(4)*n),len=Math.max(3,Math.round(run*(.4+1.5*q(5)*q(5)+q(6)*.5)/st)),to=Math.min(n-1,from+len),wide=(small?1.1:1.5)+(small?1.2:2.1)*q(8)*q(8);
          R.strokeStyle=STICK[lit?6:z];
          for(const [cut,w,al] of [[0,.55,.5],[.18,1,1]]){   // light at both ends, harder in the middle, as a hand presses
            const u=from+Math.round(len*cut),v=Math.min(n-1,to-Math.round(len*cut));if(v-u<1)continue;
            R.globalAlpha=al*(d<1.5?.78:1)*(lit?.2+.42*q(7)*q(7)+.12*q(7):.16+.34*q(7));R.lineWidth=wide*w;R.beginPath();
            for(let i=u;;i=Math.min(v,i+2)){const a=y(mix(low[i],high[i],lim(at+drift*(i-from)/len)));i>u?R.lineTo(xs[i],a):R.moveTo(xs[i],a);if(i>=v)break}R.stroke()}}}
      low=high;e+=step;k++;f.getImageData(0,0,1,1);yield;
    }
    R.setTransform(1,0,0,1,0,0);R.globalAlpha=1;R.globalCompositeOperation='destination-in';R.fillStyle=R.createPattern(bite(d),'repeat');yield;
    for(let i=0;i<6;i++){const a=Math.floor(rubbed.height*i/6),b=Math.floor(rubbed.height*(i+1)/6);R.save();R.beginPath();R.rect(0,a,rubbed.width,b-a);R.clip();R.fillRect(0,a,rubbed.width,b-a);R.restore();R.getImageData(0,0,1,1);yield}
    f.drawImage(rubbed,0,0,g.W,g.H);f.getImageData(0,0,1,1);yield;
    return {xs,near,wide};
  }
  // broad light and shade over the rock, painted tiny and drawn up: sun on the left of each rise, a cool shade on its right
  function* relief(g,shape,end,flow){
    const {small,G}=g,q=small?5:9,x0=shape[0].x,x1=shape.at(-1).x,y0=Math.min(...shape.map(p=>p.y))-q,w=Math.ceil((x1-x0)/q)+1,h=Math.ceil((end-y0)/q)+1;
    const c=make(w,h);const x=c.getContext('2d'),im=x.createImageData(w,h),px=im.data,{xs,near}=flow,st=xs[1]-xs[0];
    for(let i=0;i<w;i++){if(i%24===23)yield;
      const X=x0+i*q,at=Math.min(xs.length-3,Math.max(2,Math.round(i*q/st))),fall=lim(.5-(near[at+2]-near[at-2])/(4*st)*G.hp/12400*.5)-.5,top=G.yb-(near[at]-600)/12400*G.hp;
      for(let j=0;j<h;j++){const Y=y0+j*q,deep=Math.max(0,Y-top),v=-fall*.9*(1-lim(deep/(G.hp*.5)))+(noise((X-deep*fall)/(small?30:58),Y/(small?90:190)+2)-.5)*.75+.3*(1-lim(deep/(small?26:56)))-.1*lim(deep/(G.hp*.5));
        const o=(j*w+i)*4,cold=Y<G.yb-(9900-600)/12400*G.hp;
        if(v>0){px[o]=255;px[o+1]=246;px[o+2]=222;px[o+3]=255*lim(v)*.5}else{px[o]=cold?38:112;px[o+1]=cold?128:44;px[o+2]=cold?150:22;px[o+3]=255*lim(-v)*(cold?.5:.44)}}
    }
    x.putImageData(im,0,0);return {c,x:x0,y:y0,w:w*q,h:h*q};
  }
  return function*(g,d,shape,end){   // every yield is a place to stop, where there is no worker
    const {W,H,small,G}=g;
    const kc=make(Math.round(W*d),Math.round(H*d));const K=kc.getContext('2d',{willReadFrequently:true});K.setTransform(d,0,0,d,0,0);
    const y0=Math.min(...shape.map(p=>p.y))-4,rows=Math.max(8,Math.round(14*d*d));
    const strips=function*(paint){for(let i=0;i<rows;i++){const t=y0+(end+2-y0)*i/rows,b=y0+(end+2-y0)*(i+1)/rows,T=Math.round(t*d)/d,B=Math.round(b*d)/d;
      K.save();K.beginPath();K.rect(-1,T,W+2,B-T);K.clip();paint();K.restore();K.getImageData(0,0,1,1);yield}};
    const flow=yield* strata(g,K,shape,end,d);
    const art=yield* relief(g,shape,end,flow),chalk=yield* tooth();
    const tile=K.createPattern(chalk,'repeat'),out=small?62:G.low?40:96,fade=K.createLinearGradient(0,end-out,0,end);
    fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(.55,'rgba(0,0,0,.55)');fade.addColorStop(1,'#000');
    let air=null,u=0;
    if(g.front!=null){   // haze: past the mountain the rock goes into the air, and the scale stands in front of it
      u=g.peak-(g.lastx-g.peak)*.35;const v=g.front,at=x=>lim((x-u)/(W-u));air=K.createLinearGradient(u,0,W,0);
      [[0,0],[.15,.05],[.35,.2],[.55,.4],[.75,.58],[1,.74]].forEach(([t,o])=>air.addColorStop(at(mix(u,v,t)),`rgba(0,0,0,${o})`));air.addColorStop(1,'rgba(0,0,0,.95)')}
    const body=new Path2D();body.moveTo(shape[0].x,end+4);shape.forEach(p=>body.lineTo(p.x,p.y));body.lineTo(shape.at(-1).x,end+4);body.closePath();
    yield* strips(()=>{   // light and shade, the tooth of the paper, then the land's own outline, its haze and its fade
      K.globalCompositeOperation='source-atop';K.imageSmoothingEnabled=true;K.imageSmoothingQuality='medium';K.drawImage(art.c,art.x,art.y,art.w,art.h);
      K.fillStyle=tile;K.fillRect(art.x,art.y,art.w,art.h);
      K.globalCompositeOperation='destination-in';K.fillStyle='#000';K.fill(body);
      K.globalCompositeOperation='destination-out';if(air){K.fillStyle=air;K.fillRect(u,0,W-u+10,H)}K.fillStyle=fade;K.fillRect(-10,end-out,W+20,out+40)});
    K.clearRect(0,0,W,Math.round(y0*d)/d);K.clearRect(0,Math.round((end+2)*d)/d-1,W,H);   // the layers ran past the land above and below
    return kc;
  }}/*<LAND*/;

  /* ---------- painting the profile (cached per size; each frame is two drawImage calls) ---------- */
  function sheet(g,d){const c=document.createElement('canvas');c.width=Math.round(g.W*d);c.height=Math.round(g.H*d);const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);return [c,x]}
  function behind(g,d){
    const {W,G,line,land,far,fy}=g,[c,b]=sheet(g,d);
    // back: the scale and the real skyline west of the road
    b.font=`400 11px ${MONO}`;b.textAlign='left';b.textBaseline='middle';b.lineCap='round';b.lineWidth=2;if('letterSpacing' in b)b.letterSpacing='.9px';
    for(const z of g.scale){b.lineWidth=5;b.strokeStyle='rgba(255,253,246,.9)';b.beginPath();b.moveTo(z.l-11,z.y0-5);b.lineTo(z.l-11,z.y1+5);b.stroke();
      b.lineWidth=3;b.strokeStyle=z.bar;b.stroke();if(z.name==='TUNDRA'){b.lineWidth=1;b.strokeStyle='#6fa9c2';b.stroke()}b.fillStyle=z.ink;b.fillText(z.name,z.l,z.y)}
    b.save();b.beginPath();b.moveTo(0,0);b.lineTo(0,line[0].y);land.forEach(p=>b.lineTo(p.x,p.y));b.lineTo(W,land.at(-1).y);b.lineTo(W,0);b.closePath();b.clip();
    b.beginPath();b.moveTo(far[0].x,G.yb+90);far.forEach(p=>b.lineTo(p.x,p.y));b.lineTo(far.at(-1).x,G.yb+90);b.closePath();
    const fg=b.createLinearGradient(0,fy(8000),0,G.yb);fg.addColorStop(0,'rgba(128,188,196,.34)');fg.addColorStop(.45,'rgba(168,208,206,.26)');fg.addColorStop(1,'rgba(244,220,184,0)');b.fillStyle=fg;b.fill();
    b.restore();return c;
  }
  function road(g,f){
    const {small,line}=g,s=line.at(-1);
    // the route, as a map draws a road: a pale casing, so it parts from the rock, and a clean copper line warming to gold
    const along=color=>{const u=line[0].x,v=line.at(-1).x,gr=f.createLinearGradient(u,0,v,0);let at=-1;line.forEach((p,i)=>{const t=lim((p.x-u)/(v-u));if(t-at<.02&&i<line.length-1)return;at=t;gr.addColorStop(t,color(p.n))});return gr};
    const trace=pts=>{f.beginPath();pts.forEach((p,i)=>i?f.lineTo(p.x,p.y):f.moveTo(p.x,p.y));f.stroke()};
    f.lineCap='round';f.lineJoin='round';
    f.lineWidth=1.2;f.strokeStyle=(()=>{const u=g.beyond[0].x,v=g.beyond.at(-1).x,k=f.createLinearGradient(u,0,v,0);k.addColorStop(0,'rgba(64,140,158,.8)');k.addColorStop(g.scale.length?.75:1,'rgba(64,140,158,0)');return k})();trace(g.beyond);
    for(const [wd,al] of small?[[17,.2],[11,.4],[6.4,.95]]:[[28,.18],[18,.38],[9.5,.95]]){f.lineWidth=wd;f.strokeStyle=`rgba(255,250,234,${al})`;trace(line)}   // wide enough to show past the grains
    f.lineWidth=small?2.4:3.2;f.strokeStyle=along(n=>rgba(ramp(n),1));trace(line);
    const sg=f.createRadialGradient(s.x,s.y,0,s.x,s.y,22);sg.addColorStop(0,'rgba(255,244,214,.95)');sg.addColorStop(.35,'rgba(246,198,91,.5)');sg.addColorStop(1,'rgba(246,198,91,0)');
    f.fillStyle=sg;f.beginPath();f.arc(s.x,s.y,22,0,7);f.fill();
  }
  function order(g){   // what the land's painter needs to know, in plain data
    const {W,H,small,G,line,land,fy}=g;
    const end=G.yb+(small?70:G.low?46:104),first=land[0],lastp=land.at(-1),ox=first.x+8;
    // the land runs on past the line: to the left edge of the view, and on a phone off the right one
    const shape=[{x:-8,y:first.y+44},{x:first.x-ox*.62,y:first.y+30},{x:first.x-ox*.3,y:first.y+17},...land,...(g.scale.length?[[.12,8350],[.3,7750],[.55,7300],[.8,7050],[1,6950]].map(([u,h])=>({x:mix(lastp.x,W+8,u),y:Math.max(fy(h),lastp.y)})):[{x:W+8,y:lastp.y+(W+8-lastp.x)*1.1}])];
    return {end,shape,g:{W,H,small,G:{yb:G.yb,hp:G.hp,low:G.low},peak:line.at(-1).x,lastx:lastp.x,front:g.scale.length?g.scale[0].l-16:null}};
  }

  // the sky over the route: turquoise above, cream, a breath of apricot low down. The color script's chapter 1 (P3) when it
  // is a day sky: deep at the top, space in the middle, then the two grounds. leave: how far it has warmed for chapter 2
  const bright=h=>{const c=hex(h).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
  function day(g,b,alpha,leave){
    const {W,H}=g;
    if(!g.sky){
      const P=window.Palette&&Palette.live&&Palette.at?Palette.at(1):null,own=P&&P.deep&&P.space&&P.ground?[P.deep,P.space,...P.ground].map(c=>c.slice(0,7)):null;
      const stops=own&&own.length===4&&own.every(c=>bright(c)>.4)?own:['#8fcbd3','#d3eae2','#fbf3e2','#fbe3bd'];
      const k=g.sky=b.createLinearGradient(0,0,0,H);[0,.46,.8,1].forEach((u,i)=>k.addColorStop(u,stops[i]));
      const q=g.warm=b.createLinearGradient(0,0,0,H);['#fbf3e2','#fce9cb','#fbd9a8'].forEach((c,i)=>q.addColorStop(i/2,c))}
    b.globalAlpha=alpha;b.fillStyle=g.sky;b.fillRect(0,0,W,H);
    if(leave>0){b.globalAlpha=alpha*leave;b.fillStyle=g.warm;b.fillRect(0,0,W,H)}
  }
  function words(g,f,a,alpha){   // per frame: each stamp fades in as the light passes it, never cut by the reveal
    const {small,line}=g,n=line.length-1,seen=i=>a>=.999?1:sm((a-i/n)/.07);
    f.save();f.textBaseline='middle';
    const up=seen(g.idx.lab);f.globalAlpha=alpha*up;
    if(up>0){
    const lab=line[g.idx.lab],o=g.orbit;   // the detour: a dotted climb from the lab to orbit
    f.save();f.setLineDash([1.5,5]);f.lineCap='round';f.strokeStyle=`rgba(${INK},.62)`;f.lineWidth=1.5;f.beginPath();f.moveTo(lab.x,lab.y-8);f.lineTo(o.x,o.y+8);f.stroke();f.restore();
    f.font=`400 11px ${MONO}`;f.textAlign='left';f.textBaseline='middle';f.fillStyle=`rgba(${INK},.82)`;
    if('letterSpacing' in f)f.letterSpacing='1.1px';if(g.orb)f.fillText('ORBIT',g.orb.l,g.orb.y);
    }
    for(const L of g.labels||[]){
      const al0=seen(line.indexOf(L.p));if(al0<=0)continue;f.globalAlpha=alpha*al0;
      f.strokeStyle=`rgba(${INK},.5)`;f.lineWidth=1;f.beginPath();
      if(L.sd==='below'){f.moveTo(L.p.x,L.p.y+7);f.lineTo(L.p.x,L.t-3)}else if(L.sd==='over'){}else if(L.sd==='right'){f.moveTo(L.p.x+9,L.p.y);f.lineTo(L.l-4,L.p.y)}else{f.moveTo(L.p.x-7,L.p.y+4);f.lineTo(L.r+4,L.t+L.fs*.9)}
      f.stroke();
      f.font=`400 ${L.fs}px ${MONO}`;if('letterSpacing' in f)f.letterSpacing=(L.fs*.1).toFixed(2)+'px';f.textBaseline='top';
      const al=L.sd==='left'?'right':L.sd==='over'&&!small?'center':'left',x=al==='right'?L.r:al==='center'?(L.l+L.r)/2:L.l;f.textAlign=al;
      const second=L.t+L.fs*1.45;f.lineJoin='round';   // a breath of cream under the ink, so it reads on any layer. Round 6: soft, not a sticker's edge
      for(const [wd,al] of [[13,.07],[10,.09],[7.4,.12],[5,.17],[2.8,.24]]){f.lineWidth=wd;f.strokeStyle=`rgba(255,248,230,${al})`;f.strokeText(L.name,x,L.t);f.strokeText(L.sub,x,second)}
      f.fillStyle=`rgb(${INK})`;f.fillText(L.name,x,L.t);f.fillStyle=`rgba(${INK},.9)`;f.fillText(L.sub,x,second);
    }
    f.restore();
  }

  /* ---------- the chapter 1 CSS (the stops, the legend), injected once ---------- */
  function style(){
    if(document.getElementById('pigmentRouteCss'))return;
    const s=document.createElement('style');s.id='pigmentRouteCss';
    s.textContent=`
html{--route-edge:max(6.3vw,(100vw - 1440px)/2);--route-top:clamp(132px,calc(20*var(--svh)),240px)}   /* P7's values, for a page without P7 */
@media(max-width:1120px){html{--route-edge:5vw}}
@media(min-width:761px) and (max-height:800px){html{--route-top:max(calc(var(--bar) + 30px),calc(16*var(--svh)))}}
@media(max-width:760px) and (orientation:portrait){html{--route-edge:max(20px,5.4vw);--route-top:calc(48*var(--svh))}}
@media(max-width:370px) and (orientation:portrait),(max-height:722px) and (orientation:portrait){html{--route-top:calc(46*var(--svh))}}
@media(max-height:685px) and (orientation:landscape){html{--route-edge:max(5.6vw,env(safe-area-inset-left));--route-top:calc(var(--bar) + calc(2*var(--svh)))}}
html #passages .routeMap .legend{left:var(--p7-edge,var(--route-edge));top:var(--p7-top,var(--route-top));translate:none;width:fit-content}   /* the box hugs its words, so a chip can sit beside them */
/* a phone on its side: the box is as wide as the headline (the one-line label above may run past it), so DoorDash fits beside it */
@media(max-height:525px) and (orientation:landscape){html #passages .routeMap .legend{width:calc(var(--route-h2,33px) * 5.5)}html #passages .routeMap .legend .making{white-space:nowrap}}
html #passages .routeMap .legend h2{font-size:var(--route-h2,clamp(50px,min(5.95vw,calc(10.67*var(--svh))),121px));letter-spacing:var(--route-h2ls,-.049em);line-height:var(--route-h2lh,1.04)}
html #passages .routeMap .stops a{translate:calc(-50% + var(--route-rx,0px)) calc(-100% - var(--route-ry,20px))}
html #passages .routeMap .stops a.routeBelow{translate:calc(-50% + var(--route-rx,0px)) var(--route-ry,20px)}
html #passages .routeMap .stops a:after{left:calc(50% - var(--route-rx,0px));bottom:calc(-1 * var(--route-ry,20px) - 1px)}
html #passages .routeMap .stops a.routeBelow:after{bottom:auto;top:calc(-1 * var(--route-ry,20px) - 1px);translate:-50% -50%}
html #passages .routeMap .stops a:before{content:"";position:absolute;width:1px;left:calc(50% - var(--route-rx,0px));bottom:calc(-1 * var(--route-ry,20px) + 7px);height:max(0px,calc(var(--route-ry,20px) - 13px));background:currentColor;opacity:.4;pointer-events:none}
html #passages .routeMap .stops a.routeBelow:before{bottom:auto;top:calc(-1 * var(--route-ry,20px) + 7px)}
html #passages .routeMap .stops a{color:#2b1c14;background:#fffbf0d9;border-color:#2b1c1426;box-shadow:0 6px 22px #7a3c1c24,0 1px 0 #ffffffb0 inset;backdrop-filter:blur(14px) saturate(130%)}
html #passages .routeMap .stops a:hover{background:#fffdf7}
html #passages .routeMap .stops a svg{color:#a8451f}
html #passages .routeMap .stops a:after{background:#b5481f;box-shadow:0 0 0 3px #fffbf0,0 0 0 4.5px #7a331633}
html #passages .routeMap .stops a.routeShip:before{display:none}
@media (max-width:760px) and (max-height:722px) and (orientation:portrait){html #passages .routeMap .stops a{min-height:34px;padding:.35em .85em;font-size:12.5px}}
@media (max-width:340px) and (orientation:portrait){html #passages .routeMap .stops a{min-height:28px;padding:.2em .8em;font-size:12px}html #passages .routeMap .stops a svg{display:none}}`;
    document.head.append(s);
  }
  function headline(){   // chapter 1's headline at the size every other chapter uses
    const w=document.querySelector('#passages .words h2'),l=document.querySelector('#passages .routeMap .legend');
    if(!w||!l)return;const cs=getComputedStyle(w);
    l.style.setProperty('--route-h2',cs.fontSize);l.style.setProperty('--route-h2ls',cs.letterSpacing==='normal'?'0':cs.letterSpacing);l.style.setProperty('--route-h2lh',cs.lineHeight);
  }

  const api={
    live:true,data:DATA,raw:()=>({cache,geo,sheet,road,order,day}),
    layout(small,w,h){
      document.documentElement.dataset.route='live';   // P4a's paragraph shows only beside the profile; lay out around it
      style();headline();sizes.clear();   // the edge and the top come from CSS, so a resize reads them again
      const g=geo=build(w,h,small),placed=chips(g);g.placed=placed;g.labels=labels(g,placed);cache=bare=want=null;soon();
      last={small,handles:g.handles};
      return {points:g.stops.map(([x,y])=>[x/w,y/h]),handles:g.handles};
    },
    handles(small){return last.small===small?last.handles:null},
    profile(W,H,small){const g=build(W,H,small);return {pts:g.line.map(p=>[p.x,p.y]),alt:g.line.map(p=>Math.round(p.ft)),stops:g.stops,orbit:[g.orbit.x,g.orbit.y],summit:[g.line.at(-1).x,g.line.at(-1).y],lab:g.idx.lab,hump:g.hump}},
    path(n,W,H,small){
      const g=build(W,H,small);if(g.paths[n])return g.paths[n];
      const L=[0],P=g.line;for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].y-P[i-1].y));
      const out=[];let j=1;
      for(let k=0;k<n;k++){const s=k/(n-1)*L.at(-1);while(j<P.length-1&&L[j]<s)j++;const a=P[j-1],b=P[j],f=lim((s-L[j-1])/(L[j]-L[j-1]||1));
        out.push([mix(a.x,b.x,f)/W,mix(a.y,b.y,f)/H,Math.round(mix(a.ft,b.ft,f))])}
      return g.paths[n]=out;
    },
    skyline(W,H,small){const g=build(W,H,small);return g.line.slice(0,g.hump).map(p=>[p.x,p.y])},
    stamps(){const o=geo&&geo.orb;return [...(geo&&geo.labels||[]),...(o?[{...o,name:'ORBIT'}]:[])].map(L=>({name:L.name,l:L.l,r:L.r,t:L.t,b:L.b,edge:geo.G.edge}))},   // for the checks
    zones(){return (geo&&geo.scale||[]).map(z=>({name:z.name,lo:z.lo,top:z.top,y:z.y,ink:z.ink,l:z.l,r:z.r,t:z.t,b:z.b}))},   // the scale, for the checks
    painted(){return !!(cache&&cache.back&&!bare)},   // the land has arrived, for the checks
    cover:phase=>sm((phase||0)/.45),
    draw(ctx,w,h,t,phase,departure){
      if(!geo||geo.W!==w||geo.H!==h)return false;
      const a=phase==null?lim((t-.31)/.673):phase,d=ctx.getTransform().a||1;scale=d;
      if(a<=0)return true;   // nothing to show yet, and nothing to paint while the page opens
      if(!geo.labels)return false;
      seen=performance.now();lastDraw={n:(lastDraw?lastDraw.n:0)+1,ctx,w,h,d,t,phase,departure};
      if(cache&&cache.d!==d)cache=null;
      if(cache&&!cache.back)cache.back=behind(geo,d);
      if(!cache){ask();if(!bare||bare.d!==d){const [fore,f]=sheet(geo,d);road(geo,f);bare={back:behind(geo,d),fore,d}}}
      const come=cache&&bare?sm((seen-landed)/520):1;if(cache&&come>=1)bare=null;   // how far the land has arrived
      const cov=sm(a/.45);
      // leaving: everything drawn goes before the portrait is up, so nothing ghosts over it (critique, fix 8)
      const stay=cov*(1-sm((departure||0)*LEAVE));
      ctx.save();day(geo,ctx,cov,sm((departure||0)*2.2));
      ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=stay;ctx.drawImage((cache||bare).back,0,0);
      // the line and its ground draw on from Camelback toward Snowbowl with the light
      const head=geo.line[Math.min(geo.line.length-1,Math.floor(a*(geo.line.length-1)))].x+(a>=.999?1e4:0);
      const X=head*d,full=ctx.canvas.width,tall=ctx.canvas.height,soft=Math.round((geo.small?60:150)*d),n=30,strip=Math.ceil(soft/n);
      for(const [layer,al] of bare?cache?[[bare,1],[cache,come]]:[[bare,1]]:[[cache,1]]){
        ctx.globalAlpha=stay*al;
        if(X>=full){ctx.drawImage(layer.fore,0,0);continue}
        const from=Math.max(0,Math.round(X)-soft);if(from>0)ctx.drawImage(layer.fore,0,0,from,tall,0,0,from,tall);
        for(let i=0;i<n;i++){const l=from+i*strip;if(l>=full)break;const r=Math.min(strip,full-l);ctx.globalAlpha=stay*al*(1-sm((i+.5)/n));ctx.drawImage(layer.fore,l,0,r,tall,l,0,r,tall)}}
      ctx.restore();
      words(geo,ctx,a,stay);
      return true;
    }
  };
  return api;
})();
