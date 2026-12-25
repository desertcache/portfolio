/* Palette: the color script (package P3). One winter day, its night and the morning after: the journey's
   colors follow the story position p, graded in OKLab between the keyframes in colors.json (inlined below by
   build.py; a page opened from disk cannot fetch JSON).

   The contract. Every caller falls back to today's literal when Palette is missing, not live, or returns null.
   All of them take the story position p (0 to 9) as the journey shows it: with reduced motion p is the
   chapter at rest, so the colors match the picture.
     Palette.live         true once the script drives color
     Palette.at(p)        every field of colors.json graded at p (OKLab), hex strings
     Palette.six(p)       at(p).pal: the six colors of the light and the 2D drawings
     Palette.lights(p)    {line,comet,sweep,hot,warm,cool} hex, for the 2D drawings
     Palette.tone(p)      {hot:[r,g,b], glow, paper:[r,g,b], veil:[r,g,b], veilAmt}, floats 0 to 1
     Palette.planet(p)    {warm:[r,g,b], ice:[r,g,b]} floats 0 to 1, for pigment-meridian.js
     Palette.sky(p)       the backdrops: the opening's sky on :root, and each chapter's backdrop its own colors
     Palette.text(n)      the text custom properties for chapter n (called where data-hue changes)
     Palette.leave()      the journey is closing: every color written on :root is taken back
     Palette.relight(h)   the painted opening in another light: morning, golden, dusk, night, monsoon. Palette.light is what the painters
                          read (null in the page's own morning)
     Palette.air(p)       [top,foot]: the colors of the picture's own top and lower edge, for the mist a far chapter comes out of
     Palette.shade(p)     the desk's two shadow layers, and the soft shade behind the words that sit on a
                          painting (opacity and transform only)

   Why the backdrops are scoped. In a cut two backdrops show at once, the old one outside the aperture and the
   new one inside it, so one set of shared variables graded by p would tint the new picture with the old
   chapter's colors. Each backdrop element instead carries its own variables (--k-*), graded only across the
   chapters it belongs to: the portrait 2, the desk 3 to 4, the storm and the pines 5 to 6, the night 7, the
   Snowbowl 9. Text never changes mid-grade: it takes chapter n's colors in choose(n), where data-hue changes
   today, a moment between.py already proves has no words on screen. */
window.Palette=(()=>{
  const COLORS={"version":1,"about":"The Arizona color script: one bright day in the desert, one night, and the morning after. Keys in story position p. Interpolate in OKLab with each key\u2019s ease (smooth = smoothstep over the segment arriving at it). Text fields (ink soft muted accent base paper on line quiet etch) change only while the words are invisible; everything else is graded every frame. glow 1 = particles are light (additive), 0 = pigment. Cuts are spans where the screen is covered: the backdrop changes fast there and check 11 skips them.","fixedOpening":"morning","code":{"people":"copper","built":"turquoise","ending":"alpenglow"},"cuts":[{"name":"the fold","from":0.05,"to":0.6},{"name":"the paper cut","from":2.2,"to":2.6},{"name":"the eclipse","from":4.2,"to":4.62},{"name":"nightfall","from":6.2,"to":6.55},{"name":"the corridor","from":7.6,"to":7.96},{"name":"the flood","from":8.2,"to":8.5}],"keys":[{"p":0,"name":"clear morning","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6d5c52","accent":"#8c3817","base":"#fbf3e2","paper":"#fdf9f1","on":"#fbf3e2","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#7fc7d0","space":"#c3e4dd","sky":"#fbf1dc","flare":"#fbcd92","rays":"#ffe0a0","core":"#fffdf2","edge":"#ffd883","ground":["#c9673f","#f1d3a6"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#fbf3e2","veilAmt":0,"stamp":"Camelback \u00b7 2,704 ft \u00b7 6:58 AM"},{"p":0.05,"name":"clear morning (holds to the fold)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6d5c52","accent":"#8c3817","base":"#fbf3e2","paper":"#fdf9f1","on":"#fbf3e2","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#7fc7d0","space":"#c3e4dd","sky":"#fbf1dc","flare":"#fbcd92","rays":"#ffe0a0","core":"#fffdf2","edge":"#ffd883","ground":["#c9673f","#f1d3a6"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#fbf3e2","veilAmt":0,"stamp":"Camelback \u00b7 2,704 ft \u00b7 6:58 AM"},{"p":0.6,"name":"the open land (from the fold)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5b51","accent":"#8c3817","base":"#f8efdb","paper":"#fcf7ed","on":"#f8efdb","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#8fcfd6","space":"#e4f0e2","sky":"#fbf3e2","flare":"#fbd9a8","rays":"#fff1cf","core":"#fffdf2","edge":"#f6b27a","ground":["#fbecd0","#f8d8a8"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#f8efdb","veilAmt":0,"stamp":"Phoenix to Snowbowl \u00b7 10,400 ft of climb"},{"p":1,"name":"the open land","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5b51","accent":"#8c3817","base":"#f8efdb","paper":"#fcf7ed","on":"#f8efdb","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#8fcfd6","space":"#e4f0e2","sky":"#fbf3e2","flare":"#fbd9a8","rays":"#fff1cf","core":"#fffdf2","edge":"#f6b27a","ground":["#fbecd0","#f8d8a8"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#f8efdb","veilAmt":0,"stamp":"Phoenix to Snowbowl \u00b7 10,400 ft of climb"},{"p":2,"name":"warm morning","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6d5b51","accent":"#8c3817","base":"#fbf1dd","paper":"#fdf8ee","on":"#fbf1dd","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#fbf3e2","space":"#fcebcf","sky":"#fbd9a8","flare":"#f6b27a","rays":"#ee8f66","core":"#fff4df","edge":"#f9a66b","ground":["#f6b27a","#fbf3e2"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#fbf1dd","veilAmt":0,"stamp":"Phoenix \u00b7 1,100 ft \u00b7 8:10 AM"},{"p":2.2,"name":"warm morning (holds to the paper cut)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6d5b51","accent":"#8c3817","base":"#fbf1dd","paper":"#fdf8ee","on":"#fbf1dd","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#fbf3e2","space":"#fcebcf","sky":"#fbd9a8","flare":"#f6b27a","rays":"#ee8f66","core":"#fff4df","edge":"#f9a66b","ground":["#f6b27a","#fbf3e2"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#fbf1dd","veilAmt":0,"stamp":"Phoenix \u00b7 1,100 ft \u00b7 8:10 AM"},{"p":2.6,"name":"desert noon (from the paper cut)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5b51","accent":"#8c3817","base":"#faf0dc","paper":"#fdf8ee","on":"#faf0dc","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#d5e8e6","space":"#e9efe2","sky":"#f4ecd8","flare":"#f7e9cf","rays":"#f9ebd0","core":"#fff8ea","edge":"#c9673f","ground":["#e7cfae","#f0d9b0"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff8ec","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#faf0dc","veilAmt":0,"stamp":"Glendale \u00b7 1,150 ft \u00b7 12:24 PM"},{"p":3,"name":"desert noon","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5b51","accent":"#8c3817","base":"#faf0dc","paper":"#fdf8ee","on":"#faf0dc","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#d5e8e6","space":"#e9efe2","sky":"#f4ecd8","flare":"#f7e9cf","rays":"#f9ebd0","core":"#fff8ea","edge":"#c9673f","ground":["#e7cfae","#f0d9b0"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff8ec","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#faf0dc","veilAmt":0,"stamp":"Glendale \u00b7 1,150 ft \u00b7 12:24 PM"},{"p":4,"name":"a passing cloud","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5b52","accent":"#0f5550","base":"#f8f0de","paper":"#fcf8ef","on":"#f8f0de","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#9db4ba","space":"#bccbcb","sky":"#dfe0d4","flare":"#efe6d3","rays":"#f5ead2","core":"#fbf3e2","edge":"#8a9a6b","ground":["#a9b6b2","#ead9bb"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#f8f0de","veilAmt":0.6,"stamp":"Glendale \u00b7 1,150 ft \u00b7 2:40 PM"},{"p":4.2,"name":"a passing cloud (holds to the eclipse)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5b52","accent":"#0f5550","base":"#f8f0de","paper":"#fcf8ef","on":"#f8f0de","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#9db4ba","space":"#bccbcb","sky":"#dfe0d4","flare":"#efe6d3","rays":"#f5ead2","core":"#fbf3e2","edge":"#8a9a6b","ground":["#a9b6b2","#ead9bb"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff4df","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#f8f0de","veilAmt":0.6,"stamp":"Glendale \u00b7 1,150 ft \u00b7 2:40 PM"},{"p":4.62,"name":"storm in sunlight (from the eclipse)","ease":"smooth","ink":"#ffffff","soft":"#f6fbfb","muted":"#d3dbde","accent":"#c9f5ee","base":"#2c4450","paper":"#39505b","on":"#2c4450","line":"#ffffff26","quiet":"#ffffff17","etch":"#ffffff26","deep":"#4e6a78","space":"#6d8894","sky":"#9db4ba","flare":"#e7a873","rays":"#f6c65b","core":"#fff1cf","edge":"#f6c65b","ground":["#c9673f","#8a9a6b"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#ffffff","glow":0.4,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#2c4450","veilAmt":0,"stamp":"North of Phoenix \u00b7 3,000 ft \u00b7 4:15 PM"},{"p":5,"name":"storm in sunlight","ease":"smooth","ink":"#ffffff","soft":"#f6fbfb","muted":"#d3dbde","accent":"#c9f5ee","base":"#2c4450","paper":"#39505b","on":"#2c4450","line":"#ffffff26","quiet":"#ffffff17","etch":"#ffffff26","deep":"#4e6a78","space":"#6d8894","sky":"#9db4ba","flare":"#e7a873","rays":"#f6c65b","core":"#fff1cf","edge":"#f6c65b","ground":["#c9673f","#8a9a6b"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#ffffff","glow":0.4,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#2c4450","veilAmt":0,"stamp":"North of Phoenix \u00b7 3,000 ft \u00b7 4:15 PM"},{"p":6,"name":"golden hour on snow","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6d5b52","accent":"#8c3817","base":"#fbf2e0","paper":"#fdf9f0","on":"#fbf2e0","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#a6d6d8","space":"#dfeee3","sky":"#fbf3e2","flare":"#fbd9a8","rays":"#f6c65b","core":"#fff1cf","edge":"#f9a66b","ground":["#fffdf8","#a9cfdc"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fffdf8","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#fbf2e0","veilAmt":0,"stamp":"Into the pines \u00b7 6,500 ft \u00b7 5:31 PM"},{"p":6.2,"name":"golden hour on snow (holds to nightfall)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6d5b52","accent":"#8c3817","base":"#fbf2e0","paper":"#fdf9f0","on":"#fbf2e0","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#a6d6d8","space":"#dfeee3","sky":"#fbf3e2","flare":"#fbd9a8","rays":"#f6c65b","core":"#fff1cf","edge":"#f9a66b","ground":["#fffdf8","#a9cfdc"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fffdf8","glow":0,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#fbf2e0","veilAmt":0,"stamp":"Into the pines \u00b7 6,500 ft \u00b7 5:31 PM"},{"p":6.55,"name":"dark sky (from nightfall)","ease":"smooth","ink":"#eef1fb","soft":"#b8bed6","muted":"#979db4","accent":"#74d6cc","base":"#050716","paper":"#101323","on":"#050716","line":"#eef1fb26","quiet":"#eef1fb17","etch":"#eef1fb26","deep":"#02030a","space":"#050820","sky":"#0b1236","flare":"#131c42","rays":"#1b2346","core":"#c2d0f4","edge":"#6f7fb8","ground":["#141a33","#03050a"],"pal":["#f5f7ff","#d8e3ff","#abc2ff","#8b9ff0","#b49cf0","#f0dcb8"],"hot":"#eef2ff","glow":1,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#050716","veilAmt":0.0,"stamp":"Flagstaff \u00b7 7,000 ft \u00b7 1:45 AM"},{"p":7,"name":"dark sky","ease":"smooth","ink":"#eef1fb","soft":"#b8bed6","muted":"#979db4","accent":"#74d6cc","base":"#050716","paper":"#101323","on":"#050716","line":"#eef1fb26","quiet":"#eef1fb17","etch":"#eef1fb26","deep":"#02030a","space":"#050820","sky":"#0b1236","flare":"#131c42","rays":"#1b2346","core":"#c2d0f4","edge":"#6f7fb8","ground":["#141a33","#03050a"],"pal":["#f5f7ff","#d8e3ff","#abc2ff","#8b9ff0","#b49cf0","#f0dcb8"],"hot":"#eef2ff","glow":1,"planet":{"warm":"#ff9a5c","ice":"#6b99f2"},"veil":"#050716","veilAmt":0.0,"stamp":"Flagstaff \u00b7 7,000 ft \u00b7 1:45 AM"},{"p":7.6,"name":"dark sky (holds to the corridor)","ease":"smooth","ink":"#eef1fb","soft":"#b8bed6","muted":"#979db4","accent":"#74d6cc","base":"#050716","paper":"#101323","on":"#050716","line":"#eef1fb26","quiet":"#eef1fb17","etch":"#eef1fb26","deep":"#02030a","space":"#050820","sky":"#0b1236","flare":"#131c42","rays":"#1b2346","core":"#c2d0f4","edge":"#6f7fb8","ground":["#141a33","#03050a"],"pal":["#f5f7ff","#d8e3ff","#abc2ff","#8b9ff0","#b49cf0","#f0dcb8"],"hot":"#eef2ff","glow":1,"planet":{"warm":"#ff904a","ice":"#66c2ec"},"veil":"#050716","veilAmt":0.0,"stamp":"Flagstaff \u00b7 7,000 ft \u00b7 1:45 AM"},{"p":7.96,"name":"another desert (from the corridor)","ease":"smooth","ink":"#2b1c14","soft":"#4b3a30","muted":"#645347","accent":"#0f5550","base":"#f8e6ce","paper":"#fcf3e7","on":"#f8e6ce","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#6ea6c2","space":"#b9d3d3","sky":"#f3dfc6","flare":"#f1c79a","rays":"#e7a873","core":"#fff1cf","edge":"#f9a66b","ground":["#c9673f","#e7a873"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff1cf","glow":0,"planet":{"warm":"#ff8a3d","ice":"#61d9e6"},"veil":"#f8e6ce","veilAmt":0.6,"stamp":"Altitude: orbit \u00b7 3:12 AM"},{"p":8,"name":"another desert","ease":"smooth","ink":"#2b1c14","soft":"#4b3a30","muted":"#645347","accent":"#0f5550","base":"#f8e6ce","paper":"#fcf3e7","on":"#f8e6ce","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#6ea6c2","space":"#b9d3d3","sky":"#f3dfc6","flare":"#f1c79a","rays":"#e7a873","core":"#fff1cf","edge":"#f9a66b","ground":["#c9673f","#e7a873"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff1cf","glow":0,"planet":{"warm":"#ff8a3d","ice":"#61d9e6"},"veil":"#f8e6ce","veilAmt":0.6,"stamp":"Altitude: orbit \u00b7 3:12 AM"},{"p":8.2,"name":"another desert (holds to the flood)","ease":"smooth","ink":"#2b1c14","soft":"#4b3a30","muted":"#645347","accent":"#0f5550","base":"#f8e6ce","paper":"#fcf3e7","on":"#f8e6ce","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#6ea6c2","space":"#b9d3d3","sky":"#f3dfc6","flare":"#f1c79a","rays":"#e7a873","core":"#fff1cf","edge":"#f9a66b","ground":["#c9673f","#e7a873"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fff1cf","glow":0,"planet":{"warm":"#ff8a3d","ice":"#61d9e6"},"veil":"#f8e6ce","veilAmt":0.6,"stamp":"Altitude: orbit \u00b7 3:12 AM"},{"p":8.5,"name":"the morning after (from the flood)","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5c53","accent":"#9c2b4b","base":"#f6f4ea","paper":"#faf9f4","on":"#f6f4ea","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#86c9d2","space":"#cfe8e2","sky":"#fbf3e2","flare":"#fbdcb0","rays":"#ffe2a6","core":"#fff1cf","edge":"#f6c65b","ground":["#fffdf8","#a9cfdc"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fffdf8","glow":0,"planet":{"warm":"#ff8a3d","ice":"#61d9e6"},"veil":"#f6f4ea","veilAmt":0,"stamp":"Snowbowl, Flagstaff \u00b7 11,500 ft \u00b7 7:29 AM"},{"p":9,"name":"the morning after","ease":"smooth","ink":"#2b1c14","soft":"#54423a","muted":"#6c5c53","accent":"#9c2b4b","base":"#f6f4ea","paper":"#faf9f4","on":"#f6f4ea","line":"#2b1c142b","quiet":"#2b1c140d","etch":"#2b1c1421","deep":"#86c9d2","space":"#cfe8e2","sky":"#fbf3e2","flare":"#fbdcb0","rays":"#ffe2a6","core":"#fff1cf","edge":"#f6c65b","ground":["#fffdf8","#a9cfdc"],"pal":["#2fa9ad","#8fd3bd","#f3b93f","#f58f55","#ee6a55","#e8557c"],"hot":"#fffdf8","glow":0,"planet":{"warm":"#ff8a3d","ice":"#61d9e6"},"veil":"#f6f4ea","veilAmt":0,"stamp":"Snowbowl, Flagstaff \u00b7 11,500 ft \u00b7 7:29 AM"}]};
  const none=()=>null;
  if(!COLORS||!COLORS.keys||COLORS.keys.length<2)
    return {live:false,colors:COLORS,at:none,six:none,lights:none,tone:none,planet:none,sky:none,text:none,shade:none};
  const root=document.documentElement,K=COLORS.keys;

  /* ---- color math ---- */
  const lin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
  const gam=v=>{v=v<0?0:v>1?1:v;return v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055};
  function lab(h){
    const r=lin(parseInt(h.slice(1,3),16)/255),g=lin(parseInt(h.slice(3,5),16)/255),b=lin(parseInt(h.slice(5,7),16)/255);
    const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
    return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s,
      h.length>7?parseInt(h.slice(7,9),16)/255:-1];
  }
  function rgb(L){
    const l=(L[0]+.3963377774*L[1]+.2158037573*L[2])**3,m=(L[0]-.1055613458*L[1]-.0638541728*L[2])**3,s=(L[0]-.0894841775*L[1]-1.291485548*L[2])**3;
    return [gam(4.0767416621*l-3.3077115913*m+.2309699292*s),gam(-1.2684380046*l+2.6097574011*m-.3413193965*s),gam(-.0041960863*l-.7034186147*m+1.707614701*s)];
  }
  const two=v=>{const s=Math.round(v*255).toString(16);return s.length<2?'0'+s:s};
  const hex=(c,a)=>'#'+two(c[0])+two(c[1])+two(c[2])+(a>=0?two(a):'');
  const floats=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];

  /* ---- the keys, flattened: every color a path ("ink", "pal.3", "planet.warm") with its OKLab value ---- */
  const isHex=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(v);
  const flat=K.map(k=>{
    const o={};
    for(const f in k){
      const v=k[f];
      if(isHex(v))o[f]=lab(v);
      else if(Array.isArray(v)&&v.every(isHex))v.forEach((c,i)=>o[f+'.'+i]=lab(c));
      else if(v&&typeof v==='object'&&!Array.isArray(v))for(const g in v){if(isHex(v[g]))o[f+'.'+g]=lab(v[g])}
      else if(typeof v==='number'&&f!=='p')o[f]=v;
    }
    return o;
  });
  const paths=[...new Set(flat.flatMap(o=>Object.keys(o)))];
  // for each path, the keys that carry it (a field missing from a key is not driven there)
  const carriers={};paths.forEach(f=>carriers[f]=K.map((k,i)=>i).filter(i=>f in flat[i]));
  const ease=(k,t)=>k.ease==='linear'?t:k.ease==='hold'?0:t*t*(3-2*t);

  function value(f,p){
    const c=carriers[f];let j=0;
    if(p<=K[c[0]].p)return flat[c[0]][f];
    if(p>=K[c[c.length-1]].p)return flat[c[c.length-1]][f];
    while(j<c.length-2&&p>K[c[j+1]].p)j++;
    const a=c[j],b=c[j+1],A=flat[a][f],B=flat[b][f];
    const t=ease(K[b],(p-K[a].p)/(K[b].p-K[a].p));
    if(typeof A==='number')return A+(B-A)*t;
    return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t,A[3]<0?-1:A[3]+(B[3]-A[3])*t];
  }
  const cache=new Map();
  function at(p){
    p=Math.max(0,Math.min(9,+p||0));const key=Math.round(p*2000);
    let o=cache.get(key);if(o)return o;
    o={p:key/2000};
    for(const f of paths){
      const v=value(f,o.p),dot=f.indexOf('.');
      const out=typeof v==='number'?v:hex(rgb(v),v[3]);
      if(dot<0)o[f]=out;
      else{const a=f.slice(0,dot),b=f.slice(dot+1);if(!o[a])o[a]=/^\d+$/.test(b)?[]:{};o[a][b]=out}
    }
    if(cache.size>600)cache.clear();
    cache.set(key,o);return o;
  }

  /* ---- the opening ---- */
  // The journey always opens at first light (Sam, 19 December). One flag decides it for every package:
  // story.py's opening_first_light, which writes <html data-dawn="fixed">. Off, the opening keeps the hour the
  // page shows, its own CSS colors and its own light (the ramps below, from layer 3's thread.js), and the
  // script takes over through the fold. On, key 0 (a clear morning) drives the opening too, over the page's own
  // morning preset, which brings the dark ink and the light controls; pigment-sky.js draws the sky itself.
  const FIXED=root.dataset.dawn==='fixed'&&COLORS.fixedOpening||false;
  // The dawn is the opening nobody chose. The sky dialog (opened from the painting page) lights this same scene,
  // so once a visitor picks a sky the page is marked data-picked and shows exactly that one: "First light" is
  // data-sky="morning" like the default, and only the mark tells them apart. A reload opens at first light again.
  const own=()=>!!FIXED&&!root.dataset.picked&&root.dataset.sky===FIXED;
  // Without the paintings (a page opened from disk, no WebGL, "Show painting") the picker shows the five older skies; with them, relight() below.
  const older=()=>location.protocol==='file:'||!!root.dataset.flat||root.classList.contains('pastel');
  if(FIXED){
    const picked=()=>{
      if(root.dataset.picked||!older())return;
      root.dataset.picked='1';
      if(root.dataset.mode==='home'){sky(0);if(typeof Sky!=='undefined')Sky.resize();if(typeof Passage!=='undefined'&&Passage.repaint)Passage.repaint()}
    };
    // another hour: the moment the page changes to it, after its painting has decoded
    new MutationObserver(()=>{if(root.dataset.sky!==FIXED)picked()}).observe(root,{attributes:true,attributeFilter:['data-sky']});
    // the same hour as the default: the page sees no change, so listen for the choice itself
    const morning=()=>{const h=+new Intl.DateTimeFormat('en-GB',{timeZone:'America/Phoenix',hourCycle:'h23',hour:'numeric'}).format(new Date());return h>=5&&h<12};
    document.addEventListener('click',e=>{
      const b=e.target.closest&&e.target.closest('[data-hour]');
      if(b&&(b.dataset.hour===FIXED||b.dataset.hour==='auto'&&morning()))picked();
    });
    const none=()=>{if(older())document.querySelectorAll('button[data-hour]').forEach(b=>b.setAttribute('aria-pressed','false'))};   // of the older skies nothing is chosen yet; the painted opening is "First light"
    if(document.readyState==='complete')none();else addEventListener('load',none,{once:true});   // after every other script has started
  }
  const HOURS={
    dusk:['#ffe6bd','#ffc594','#ff926c','#ef92aa','#c29be2','#9eafff'],
    golden:['#ffe5ad','#ffd485','#ffb670','#ff9459','#ef8063','#d7796e'],
    morning:['#ffe6c8','#ffd5bf','#fbb0af','#eb97bc','#d6a4de','#a896e5'],
    night:['#eaf4ff','#c8dfff','#95c3fa','#84a3f7','#a79af9','#e3c1ff'],
    monsoon:['#ecfdff','#b8f7ff','#79dee2','#56b6cd','#729fda','#928de4']
  };
  const HOT0='#fff2d6',FOLD=(COLORS.cuts||[]).find(c=>c.from<.5)||{from:.05,to:.6};
  const blend=(a,b,t)=>{const A=lab(a),B=lab(b);return hex(rgb([0,1,2].map(i=>A[i]+(B[i]-A[i])*t)),-1)};
  // at(p), with the opening's light standing in for key 0 while the opening keeps its own hour
  function lit(p){
    if(p>=FOLD.to||own())return at(p);
    const hour=HOURS[root.dataset.sky]||HOURS.dusk,next=at(FOLD.to);
    const u=Math.max(0,(p-FOLD.from)/(FOLD.to-FOLD.from)),t=u*u*(3-2*u);
    return Object.assign({},at(p),t?{pal:hour.map((h,i)=>blend(h,next.pal[i],t)),hot:blend(HOT0,next.hot,t)}:{pal:hour,hot:HOT0});
  }

  /* ---- writers ---- */
  const ROOT_SKY=['deep','space','sky','flare','rays','core','edge'];
  const TEXT=['ink','soft','muted','accent','base','paper','on','line','quiet','etch'];
  const written=new WeakMap();
  function put(el,name,v){
    let w=written.get(el);if(!w)written.set(el,w={});
    if(w[name]===v)return;w[name]=v;
    if(v==null)el.style.removeProperty(name);else el.style.setProperty(name,v);
  }
  const SCOPED=[['portraitArt',2,2],['deskArt',3,4],['amber',5,6],['spaceDust',7,7],['horizon',9,9]];
  let scoped=null;
  function backdrop(el,q){
    const c=at(q);
    ROOT_SKY.forEach(f=>put(el,'--k-'+f,c[f]));
    put(el,'--k-g0',c.ground[0]);put(el,'--k-g1',c.ground[1]);put(el,'--k-veil',c.veil);
  }
  // Without WebGL the opening is the painted morning, asked for the moment the terrain gives up.
  function painted(){const img=document.getElementById('original');if(!root.dataset.flat||!own()||!img||/day\/camelback/.test(img.src))return;
    const tall=matchMedia('(max-width:760px) and (orientation:portrait)').matches,px=innerWidth*Math.min(devicePixelRatio||1,2);
    img.src='assets/journey/day/camelback-r6-'+(tall?'tall-'+(px>600?720:540):'wide-'+(px>1100?2048:1024))+'.webp'}   // a still of this very opening
  new MutationObserver(painted).observe(root,{attributes:true,attributeFilter:['data-flat']});
  /* ---- the light (round 6) ----
     The sun on the first screen is a button, and the picker in the Lab asks for an hour by name. It is the same painting, lit again: the first
     sun goes down behind the saddle, and the next one, or the moon, comes up in its own colors. `mul`, `add` and `sat` are what the light does to
     paint on the land, `air` what it does to the clouds; `orb` is the sun from its crown down, its line, and the air against it. data-sky stays
     "morning", since every script that asks wants to know whether this is the painted opening; data-light names the hour, and data-ink="light"
     says the words are pale on it. */
  const HOUR={
    morning:{},
    golden:{deep:'#6fb3bb',space:'#e9dcb6',sky:'#fcc877',flare:'#f5924a',core:'#fffaf0',rays:'#ffbf62',edge:'#f59f38',mul:[1.03,.86,.66],add:[.025,.005,-.01],sat:.98,air:[1.02,.86,.70],
      orb:[1,.972,.82, 1,.85,.45, .97,.58,.2, 1,.66,.3]},
    dusk:{deep:'#24335f',space:'#5d4078',sky:'#9c4564',flare:'#ff9c5e',core:'#ffe9c4',rays:'#ff8a5a',edge:'#ff7a42',mul:[.78,.47,.56],add:[.03,0,.05],sat:.92,air:[.92,.58,.62],
      orb:[1,.93,.74, 1,.72,.38, .95,.42,.24, 1,.5,.3],stars:.8,halo:.55,foot:.52,low:1},
    night:{deep:'#0a1430',space:'#152c58',sky:'#27507f',flare:'#477ba0',core:'#f4f7ff',rays:'#7fa9e0',edge:'#b9cdf0',mul:[.34,.46,.80],add:[0,.012,.045],sat:.38,air:[.42,.55,.88],
      orb:[.98,.985,1, .86,.91,.98, .62,.74,.94, .45,.6,.9],stars:2.1,halo:.55,foot:.34,moon:1,low:1},
    monsoon:{deep:'#213b49',space:'#2f525f',sky:'#385b64',flare:'#dcc290',core:'#fdf3d8',rays:'#ecd7a2',edge:'#dcc08a',mul:[.60,.56,.58],add:[-.005,.008,.02],sat:.86,air:[.455,.55,.61],
      orb:[1,.98,.9, .98,.92,.76, .9,.8,.56, .95,.85,.6],halo:.22,foot:.52,storm:1,low:1}
  },TURN=1900;
  let hour='morning',from=null,to=null,turnAt=0,turnId=0,worn=true,inkNow=null;
  const known=new Map();
  function numbers(k){
    if(!known.has(k)){
      const o=HOUR[k],c=at(0),n={dip:0,mul:o.mul||[1,1,1],add:o.add||[0,0,0],air:o.air||[1,1,1],orb:o.orb||[1,.996,.965, 1,.945,.76, .99,.74,.36, 1,.80,.46],
        sat:o.sat==null?1:o.sat,stars:o.stars||0,halo:o.halo==null?1:o.halo,moon:o.moon||0,storm:o.storm||0,foot:o.foot||0};
      ROOT_SKY.forEach(f=>n[f]=floats(o[f]||c[f]));known.set(k,n);
    }
    return known.get(k);
  }
  function between(a,b,u,late){                       // two lights, u of the way; `late` is which sun is up
    const o={dip:0,orb:late?b.orb:a.orb,moon:late?b.moon:a.moon};
    ROOT_SKY.forEach(f=>o[f]=floats(blend(hex(a[f]),hex(b[f]),u)));
    for(const f of ['mul','add','air'])o[f]=a[f].map((v,i)=>v+(b[f][i]-v)*u);
    for(const f of ['sat','stars','halo','storm','foot'])o[f]=a[f]+(b[f]-a[f])*u;
    return o;
  }
  const repaint=()=>{if(typeof Terrain!=='undefined'&&root.classList.contains('opened'))Terrain.render(0,0,0,0,-.392);if(typeof Sky!=='undefined'&&Sky.again)Sky.again()};
  function wear(){                                    // the page's side of it: the words' ink, the caption's hour, the browser's bar
    worn=true;if(hour==='morning')delete root.dataset.light;else root.dataset.light=hour;
    inkNow=null;barNow='';barDue=0;
    requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('turning')));      // once the new ink is on, out of sight
    if(root.dataset.mode==='home'){sky(restP<0?shown:restP);if(shown<.5){text(0);bar(shown);footing(shown)}}
    if(window.Stamp&&Stamp.light)Stamp.light();
  }
  function arrive(){cancelAnimationFrame(turnId);turnId=0;if(!worn)wear();api.light=hour==='morning'?null:numbers(hour)}
  function turn(now){
    turnId=0;const u=Math.min(1,(now-turnAt)/TURN),late=u>.46;
    if(!worn&&u>.4)wear();
    if(u>=1){arrive();repaint();return}
    api.light=between(from,to,S(.06,.86,u),late);api.light.dip=late?1-S(.46,1,u)*(2-S(.46,1,u)):S(0,.46,u);
    repaint();turnId=requestAnimationFrame(turn);
  }
  function relight(key,now){
    if(!HOUR[key]||older())return false;
    if(key===hour)return true;
    from=api.light||numbers(hour);to=numbers(key);hour=key;worn=false;
    if(now||calm.matches||root.dataset.mode!=='home'||shown>.004||document.hidden||!root.classList.contains('opened')){arrive();if(root.dataset.mode==='home'&&typeof Passage!=='undefined'&&Passage.repaint){Passage.repaint();repaint()}return true}
    root.classList.add('turning');turnAt=performance.now();if(!turnId)turnId=requestAnimationFrame(turn);
    return true;
  }
  // Pale words only while the dark sky is behind them: as the land folds, chapter 1's paper opens round the ring.
  function ink(p){
    const want=HOUR[hour].low&&own()&&p<.16?'light':'';if(want===inkNow)return;
    inkNow=want;if(want)root.dataset.ink=want;else delete root.dataset.ink;if(p<.5)text(0);
  }

  /* ---- the opening, alive: three balloons, and light travelling along the mountain's strata ---- */
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  let fleet=null,flying=null;
  function balloons(p){
    const on=p<.34&&own();
    if(!fleet){
      const host=document.getElementById('home');if(!on||!host)return;
      fleet=document.createElement('div');fleet.className='p3-balloons';fleet.setAttribute('aria-hidden','true');
      for(let i=1;i<4;i++){const b=document.createElement('i');b.className='b'+i;b.append(document.createElement('b'));fleet.append(b)}
      host.before(fleet);
    }
    // they lift out of the frame as the land starts to fold
    const u=S(.03,.3,p);
    if(on!==flying){flying=on;fleet.style.visibility=on?'visible':'hidden';fleet.classList.toggle('on',on)}
    if(on)for(let i=0;i<3;i++)fleet.children[i].style.transform='translate3d('+(u*[-4,5,3][i]).toFixed(2)+'vw,'+(-u*u*[95,120,80][i]).toFixed(2)+'svh,0)';
  }
  // The sweep: the ridge drawn again 24 times a second while the opening rests, and never otherwise.
  let sweepAt=0,sweepId=0,sweepT=0,restP=-1;
  function sweeping(now){
    sweepId=0;
    if(restP!==0||!own()||document.hidden||calm.matches||root.dataset.mode!=='home'||!root.classList.contains('terrainReady')||root.classList.contains('pastel')||root.classList.contains('watching'))return;
    if(now-sweepT>41){
      sweepAt=(sweepAt+Math.min(.1,(now-sweepT)/1000)/15)%1;sweepT=now;api.sweep=sweepAt;
      if(root.classList.contains('opened'))Terrain.render(0,0,0,0,-.392);
    }
    sweepId=requestAnimationFrame(sweeping);
  }
  function rest(p){restP=p;if(p===0&&!sweepId)sweepId=requestAnimationFrame(sweeping)}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)rest(restP)});
  function sky(p){
    shown=p;if(p<1)painted();balloons(p);rest(p);if(turnId&&p>.004)arrive();if(p<1.2)ink(p);
    // the opening's sky (#firmament) keeps key 0 for as long as it is on screen
    const c0=at(0);
    ROOT_SKY.forEach(f=>put(root,'--'+f,own()?HOUR[hour][f]||c0[f]:null));
    if(!scoped)scoped=SCOPED.map(([id,lo,hi])=>[document.getElementById(id),lo,hi]).filter(s=>s[0]);
    for(const [el,lo,hi] of scoped){
      // a backdrop is graded only while it can be on screen, and only across its own chapters
      if(p<lo-1.4||p>hi+1.4)continue;
      backdrop(el,Math.max(lo,Math.min(hi,p)));
    }
    return true;
  }
  // Chapters whose painting runs bright clouds behind the menu: it sits in glass there (pigment-color.css).
  const GLASS={5:1};
  // The chrome follows the picture, not the chapter: it is still night until the desert has opened.
  const DOOR=7.9,picture=n=>{const on=window.Change&&Change.ink?Change.ink(n):null;return on!=null?on:n===8&&shown<DOOR?7:n===6&&window.Sand&&Sand.on()&&shown<Sand.sun?5:n},hue=n=>(n=picture(n),n===7?'night':n===5?'dark':n?'paper':'');
  let shown=0;
  function text(n){
    n=picture(Math.max(0,Math.min(9,n|0)));
    const c=at(!n&&root.dataset.ink?7:n),mine=n>0||own(),h=hue(n);      // pale words over a dark sky are the night's
    if(h&&root.dataset.hue&&root.dataset.hue!==h)root.dataset.hue=h;
    TEXT.forEach(f=>put(root,'--'+f,mine?c[f]:null));put(root,'--p3-glass',GLASS[n]||n===8&&shown<7.985&&!(window.Change&&Change.on('Dive'))?'1':null);put(root,'--p3-stamp',n===5&&shown<4.5&&window.Change&&Change.ink&&Change.ink(5)===5?'1':null);   // at 8, until the last of the dark corridor is gone
    return true;
  }

  // Outside the journey every section keeps its own colors: hand back everything written on :root.
  function leave(){
    clearTimeout(barLate);barNow='';barDue=0;root.style.backgroundColor='';
    arrive();delete root.dataset.ink;inkNow=null;
    restP=-1;if(fleet){fleet.style.visibility='hidden';fleet.classList.remove('on');flying=null}
    if(under)under.classList.remove('on');lit3=null;
    [...ROOT_SKY,...TEXT,'p3-glass','p3-stamp'].forEach(f=>put(root,'--'+f,null));return true}

  /* ---- the desk's shadows: a palo verde at noon (3), the storm's cloud (4) ---- */
  const S=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  let tree=null,cloud=null,tall=null,under=null,underAt='',lit3=null;
  // Words over a painting stand in a soft shade of that scene's own dark (pigment-color.css, .p3-veil): one
  // layer between the pictures and the words, its drawing changed only while it is clear.
  let veil=null,veilN='',veilAt='';
  function words(p){
    if(!veil){
      const at=document.getElementById('passages');if(!at)return;
      veil=document.createElement('div');veil.className='p3-veil';veil.setAttribute('aria-hidden','true');at.before(veil);
    }
    // without the paintings chapter 8 is the ship's dark corridor, so its shade stays until the mountain has come
    const late=window.Paintings&&Paintings.covers&&Paintings.covers('landing')?0:.16,n=p<5.5?5:p<6.5?6:p<7.5?7:p<8.46+late?8:9;
    const a=n===9?S(8.5,8.74,p):n===8?S(7.95,8,p)*(1-(window.Change&&Change.on('Rise')?S(8.14,8.32,p):S(8.2+late*1.7,8.42+late,p))):(window.Sand&&Sand.on()&&n===6?(Sand.mode===2?S(5.775,5.93,p):S(5.68,5.88,p)):S(n-.42,n-.2,p))*(1-(window.Sand&&Sand.on()&&n===5?S(5.12,5.32,p):window.Change&&Change.leave&&Change.leave(n)?S(n+Change.leave(n)[0],n+Change.leave(n)[1]+.03,p):S(n+.2,n+.42,p))),v=a<.002?'0':a.toFixed(3);
    // on a phone the words start at their own height in each chapter (--p7-top, set on them): stand behind that
    const at=n+'/'+innerWidth+'x'+Pane.small();
    if(veilAt!==at){
      veilAt=at;const w=document.querySelectorAll('#passages .beat')[n-1],t=w&&w.querySelector('.words');
      const top=t&&getComputedStyle(t).getPropertyValue('--p7-top').trim();
      if(top)veil.style.setProperty('--p7-top',top);
    }
    if(veilN!==String(n))veil.dataset.n=veilN=String(n);   // n changes halfway, where it is clear
    if(veil.style.opacity!==v){veil.style.opacity=v;veil.style.visibility=v==='0'?'hidden':'visible'}
  }
  // The browser's own bar takes the color of the picture's top edge (tools/bar.py measures it), and so does what shows past the ends of
  // the page when a finger pulls it. A sky the visitor picked is its own.
  const BAR={"tall":[[0.0,"#80c8d1"],[0.15,"#82c6ce"],[0.2,"#91c2c4"],[0.25,"#8cccd3"],[0.65,"#93d0d5"],[0.7,"#add8d9"],[0.8,"#90cfd6"],[1.15,"#90cfd6"],[1.25,"#a3d5d9"],[1.4,"#efebda"],[1.5,"#f6ead6"],[2.1,"#f4e4ce"],[2.45,"#f5e5cf"],[2.5,"#e4d6b3"],[2.55,"#f0debd"],[2.6,"#f0e0c0"],[2.65,"#edd9b5"],[2.75,"#eee2c3"],[3.4,"#ebe0c1"],[3.5,"#ddd6b8"],[3.65,"#ede2c4"],[4.15,"#d8d0b7"],[4.4,"#b0b2a1"],[4.45,"#b7b4a0"],[4.5,"#4e6a78"],[4.6,"#4e6a78"],[4.65,"#56717d"],[4.7,"#879798"],[4.75,"#acb2a8"],[5.05,"#b2b6ac"],[5.3,"#acb2a8"],[5.45,"#a2aea5"],[5.5,"#a2aea5"],[5.6,"#84bdbb"],[5.7,"#7ac2c5"],[5.8,"#71b7bb"],[6.25,"#75b9bb"],[6.4,"#87c1bf"],[6.45,"#88c1c0"],[6.5,"#5a959e"],[6.55,"#245465"],[6.6,"#090c20"],[7.25,"#07091a"],[7.3,"#030308"],[7.7,"#020206"],[7.75,"#99846c"],[7.8,"#75614a"],[7.85,"#775f43"],[7.9,"#71b2bc"],[7.95,"#73bbc9"],[8.2,"#73bbc9"],[8.35,"#7fbec6"],[8.5,"#87c2d6"],[8.75,"#7cb9d2"],[9.0,"#7cb9d2"]],"tallFoot":"#ebefe9","wide":[[0.0,"#80c8d0"],[0.15,"#83c7ce"],[0.2,"#9ac6c1"],[0.25,"#93ced1"],[0.3,"#a1cfca"],[0.35,"#b2bda3"],[0.4,"#bcb497"],[0.5,"#c4b697"],[0.6,"#b5c2b0"],[0.65,"#98cdcd"],[0.7,"#acd8d7"],[0.8,"#90cfd6"],[1.15,"#90cfd6"],[1.25,"#a2d4d7"],[1.4,"#f0eddc"],[1.5,"#f8eed9"],[2.45,"#f7ead4"],[2.5,"#f4e6c8"],[2.6,"#f3ead5"],[3.35,"#f2ebd9"],[3.45,"#ebdec7"],[3.6,"#f2ead6"],[4.2,"#eae4d3"],[4.45,"#bcbfb5"],[4.6,"#5d7680"],[4.65,"#55737e"],[4.7,"#63838c"],[4.75,"#688386"],[4.85,"#859c9e"],[5.35,"#869b9b"],[5.5,"#81999a"],[5.55,"#87abac"],[5.6,"#90c8c8"],[5.7,"#93d0d3"],[6.0,"#94cbcd"],[6.25,"#96cccd"],[6.35,"#a0cecb"],[6.45,"#a1d0ce"],[6.5,"#679ca4"],[6.55,"#225160"],[6.6,"#080a19"],[7.25,"#080a17"],[7.4,"#080607"],[7.65,"#040507"],[7.7,"#0a0c10"],[7.75,"#3a363b"],[7.8,"#53483b"],[7.9,"#675c4e"],[7.95,"#749ca0"],[8.0,"#74bcc9"],[8.2,"#77bcc8"],[8.35,"#83bdc4"],[8.4,"#88c1c7"],[8.45,"#aed7e0"],[8.5,"#84c1d8"],[8.65,"#8bc2d8"],[8.7,"#93c6db"],[9.0,"#8ec3d7"]],"wideFoot":"#cde5e9","tallUnder":{"day":[[0.0,"#e7caa2"],[0.1,"#e9cca3"],[0.15,"#dbcca5"],[0.3,"#e5c59d"],[0.35,"#f5d8ac"],[0.65,"#efd7b2"],[0.7,"#f6e1bf"],[0.85,"#f9dfb4"],[1.45,"#fbdbb4"],[1.8,"#f8ca9a"],[2.5,"#f8ca9a"],[2.55,"#e7b588"],[2.6,"#f8ecdb"],[2.65,"#fdf5e8"],[4.6,"#fbf4e5"],[4.65,"#c08259"],[4.8,"#a56444"],[4.85,"#a36243"],[4.9,"#874a32"],[5.3,"#894f35"],[5.5,"#905538"],[5.55,"#a78673"],[5.6,"#cdd7d2"],[5.65,"#dcebe7"],[5.8,"#f5f4e6"],[6.25,"#edefe3"],[6.4,"#d6e9e8"],[6.45,"#d5e9e8"],[6.5,"#6d6b66"],[6.55,"#2b1c14"],[6.6,"#131019"],[6.65,"#090c21"],[7.25,"#080a1d"],[7.3,"#0c1025"],[7.35,"#080c1d"],[7.4,"#020305"],[7.6,"#020205"],[7.7,"#0c0f14"],[7.75,"#040612"],[7.8,"#1a1f23"],[7.85,"#1e2124"],[7.9,"#31302e"],[7.95,"#383734"],[8.0,"#f4d7b9"],[8.2,"#f4d7b9"],[8.25,"#f2d1b2"],[8.4,"#e6ab7d"],[8.5,"#d0e5e9"],[8.65,"#e7f4f1"],[8.8,"#ebf0ea"],[9.0,"#ebf0ea"]],"lights":{"golden":[[0.0,"#f3af69"],[0.1,"#f5b06a"],[0.15,"#e7b16b"],[0.2,"#eead68"],[0.25,"#e8b06f"],[0.3,"#ebb782"],[0.35,"#f8d19c"],[0.5,"#f8d4a4"]],"dusk":[[0.0,"#5a2e32"],[0.05,"#5a2e33"],[0.1,"#70393f"],[0.2,"#b86069"],[0.25,"#b6696f"],[0.35,"#e9ba9d"],[0.5,"#ebc3a4"]],"night":[[0.0,"#334370"],[0.05,"#334370"],[0.2,"#4e66a6"],[0.25,"#576ca3"],[0.3,"#a69695"],[0.35,"#cabbac"],[0.5,"#d3c3b0"]],"monsoon":[[0.0,"#433832"],[0.05,"#433832"],[0.1,"#52463e"],[0.15,"#6f6258"],[0.2,"#867466"],[0.25,"#897a6c"],[0.3,"#bd9e80"],[0.35,"#dbc09c"],[0.5,"#e0c7a3"]]}},"wideUnder":{"day":[[0.0,"#e2c69e"],[0.2,"#e5c9a1"],[0.3,"#dac4a1"],[0.35,"#e7c196"],[0.45,"#eacba2"],[0.6,"#e4c39f"],[0.65,"#ddbf9d"],[0.7,"#f3debc"],[0.85,"#fadfb5"],[1.55,"#f6dbb7"],[1.9,"#f5d3ac"],[2.35,"#f7d7af"],[2.5,"#f4e1c2"],[2.55,"#f7e1c5"],[2.6,"#f8ecd7"],[3.35,"#f6eedb"],[3.6,"#f0ead8"],[4.1,"#eae5d5"],[4.4,"#b1b8b0"],[4.55,"#cca17f"],[4.6,"#cd966e"],[4.85,"#b98a66"],[4.9,"#99755b"],[5.2,"#93735b"],[5.5,"#a4795a"],[5.55,"#ba9e87"],[5.6,"#dcded3"],[5.65,"#e4ebe1"],[5.8,"#f8f3e4"],[6.15,"#f3eddd"],[6.45,"#e1ebe2"],[6.5,"#736d65"],[6.55,"#2b1c14"],[6.6,"#15121a"],[6.7,"#0b1026"],[7.25,"#0c1126"],[7.4,"#040608"],[7.5,"#040609"],[7.65,"#1f272b"],[7.7,"#171719"],[7.75,"#23232b"],[7.8,"#222426"],[7.85,"#2f2f2e"],[7.9,"#605346"],[7.95,"#be9977"],[8.0,"#efc299"],[8.4,"#eebf94"],[8.5,"#e3ebe7"],[8.65,"#ebf2ee"],[8.8,"#e3ebe7"],[9.0,"#e3ebe7"]],"lights":{"golden":[[0.0,"#ecab66"],[0.2,"#efae69"],[0.25,"#e7ab6a"],[0.3,"#e4ba8a"],[0.35,"#eeb985"],[0.5,"#ecc18e"]],"dusk":[[0.0,"#572d32"],[0.05,"#582d32"],[0.1,"#6c383e"],[0.15,"#9c4f58"],[0.2,"#b8606a"],[0.25,"#b6656a"],[0.3,"#bd8b81"],[0.35,"#d3a089"],[0.5,"#d6a691"]],"night":[[0.0,"#31416c"],[0.05,"#31416c"],[0.1,"#364878"],[0.15,"#435994"],[0.2,"#4c64a5"],[0.25,"#54679e"],[0.3,"#8f888c"],[0.35,"#aca09d"],[0.5,"#afa6a4"]],"monsoon":[[0.0,"#403731"],[0.05,"#403731"],[0.1,"#50443c"],[0.15,"#726156"],[0.2,"#877568"],[0.25,"#897668"],[0.3,"#9c8d74"],[0.35,"#c6ab89"],[0.5,"#c5ae8f"]]}}},UPRIGHT=matchMedia('(max-width:760px) and (orientation:portrait)');let barNow='',barDue=0,barLate=0,barMeta=null;
  const along=(k,p)=>{let i=1;while(i<k.length-1&&k[i][0]<p)i++;const [a,x]=k[i-1],[b,y]=k[i],t=Math.max(0,Math.min(1,(p-a)/(b-a||1))),on=(h,j)=>parseInt(h.slice(j,j+2),16);
    return '#'+[1,3,5].map(j=>two((on(x,j)*(1-t)+on(y,j)*t)/255)).join('')};
  function top(p,tall){
    const c=window.Change&&Change.edge&&Change.edge(tall,false,p)||along(BAR[tall?'tall':'wide'],p);
    if(p<.5&&!own())return getComputedStyle(root).getPropertyValue('--deep').trim()||c;
    return p<.42&&hour!=='morning'?blend(HOUR[hour].deep,c,S(.1,.4,p)):c;
  }
  function air(p){
    if(!BAR)return null;
    const tall=UPRIGHT.matches,a=top(p,tall),k=BAR[tall?'tallUnder':'wideUnder'],lit=k&&p<.5&&hour!=='morning'&&k.lights[hour];
    return [a,!k||p<.5&&!own()?a:along(lit||k.day,p)];
  }
  function bar(p){
    if(!BAR)return;
    clearTimeout(barLate);const now=performance.now();if(now<barDue){barLate=setTimeout(()=>root.dataset.mode==='home'&&bar(p),110);return}
    const tall=UPRIGHT.matches,c=top(p,tall);
    if(c===barNow&&barMeta&&barMeta.content===c)return;          // routing.js writes it too, as each page settles
    barNow=c;barDue=now+90;barMeta=barMeta||document.querySelector('meta[name="theme-color"]');if(barMeta)barMeta.content=c;
    root.style.backgroundColor=p>8.8?BAR[tall?'tallFoot':'wideFoot']:c;
  }
  // On a phone the address bar folds away and the window grows under the stage, which keeps its size so that nothing jumps. There the ground goes on:
  // the color of the picture's own lower edge (tools/bar.py measures that too), and the last of the picture melts into it.
  let ground=null,melt=null,groundNow='';
  function footing(p){
    const k=BAR&&BAR[UPRIGHT.matches?'tallUnder':'wideUnder'];if(!k||Pane.large()-Pane.small()<3)return;
    if(!ground){
      const pin=document.getElementById('pinned');if(!pin||!veil)return;
      [ground,melt]=['p3-ground','p3-melt'].map(c=>{const e=document.createElement('i');e.className=c;e.setAttribute('aria-hidden','true');return e});pin.before(ground);veil.after(melt);
    }
    const lit=p<.5&&hour!=='morning'&&k.lights[hour],c=p<.5&&!own()?'transparent':window.Change&&Change.edge&&Change.edge(UPRIGHT.matches,true,p)||along(lit||k.day,p);
    if(c!==groundNow){groundNow=c;ground.style.backgroundColor=melt.style.backgroundColor=c}
  }
  function shade(p){
    words(p);bar(p);footing(p);
    if(p<1.6||p>4.9){if(tree){tree.style.opacity='0';cloud.style.opacity='0';if(lit3){lit3=false;under.classList.remove('on')}}return true}
    const desk=document.getElementById('deskArt');if(!desk)return null;
    const W=innerWidth,H=Pane.small(),t=UPRIGHT.matches;
    if(!tree){
      tree=document.createElement('div');cloud=document.createElement('div');
      tree.className='p3-shade p3-tree';cloud.className='p3-shade p3-cloud';
      tree.setAttribute('aria-hidden','true');cloud.setAttribute('aria-hidden','true');
      // a sheet the size of the desk, laid between the paper form and the tablet
      under=document.createElement('div');under.className='p3-under';under.append(tree,cloud);
      const glass=document.getElementById('glass');if(glass)glass.before(under);else desk.append(under);
    }
    const at=W+'x'+H;
    if(underAt!==at){
      underAt=at;const b=under.parentNode,d=desk.getBoundingClientRect(),r=b.getBoundingClientRect(),k=d.width/(desk.offsetWidth||1)||1;
      under.style.cssText='left:'+(d.left-r.left)/k+'px;top:'+(d.top-r.top)/k+'px;width:'+desk.offsetWidth+'px;height:'+desk.offsetHeight+'px';
    }
    if(window.Glass&&Glass.on&&Glass.on())p=3;else if(window.Wet&&Wet.on&&Wet.on())p=4;else if(window.Snap&&Snap.on&&Snap.on())p=Snap.pose(p);const live=p>2.45&&p<4.62;if(live!==lit3){lit3=live;under.classList.toggle('on',live)}
    if(t!==tall){tall=t;tree.classList.toggle('tall',t);cloud.classList.toggle('tall',t)}
    // a breath of opacity before they are needed, so the images decode before the cut reaches them
    const warm=p<2.4?.002:0;
    const leaf=S(2.45,2.75,p)*(1-S(4.04,4.34,p)),u=S(2.6,4.0,p);   // the sun is out until the cloud takes it
    tree.style.opacity=Math.max(warm,leaf).toFixed(3);
    tree.style.transform='translate3d('+(-1.2*u).toFixed(3)+'vw,'+(.6*u).toFixed(3)+'vh,0)';
    // at rest the cloud has reached only the desk's far corner; it comes on over the desk as the visitor leaves
    // (the phone's image is 128vw wide, so it stops at -24vw: with its drift, any further would show its right edge)
    const rest=t?46:50,end=t?-24:-34,x=p<4?108+(rest-108)*S(3.5,4,p):rest+(end-rest)*S(4.02,4.5,p);
    cloud.style.opacity=p>=4.62?'0':Math.max(warm,S(3.55,3.85,p)).toFixed(3);   // the eclipse has closed over the desk
    cloud.style.transform='translate3d('+x.toFixed(2)+'vw,0,0)';
    return true;
  }

  const api={
    live:true,sweep:0,colors:COLORS,at,
    six:p=>lit(p).pal.slice(),
    lights:p=>{const c=lit(p);return {line:c.pal[1],comet:c.pal[2],sweep:c.pal[0],hot:c.hot,warm:c.pal[5],cool:c.pal[2]}},
    tone:p=>{const c=lit(p);return {hot:floats(c.hot),glow:c.glow,paper:floats(c.paper),veil:floats(c.veil),veilAmt:c.veilAmt}},
    planet:p=>{const c=at(p);return {warm:floats(c.planet.warm),ice:floats(c.planet.ice)}},
    sky,text,hue,shade,air,leave,light:null,relight,older
  };
  return api;
})();
