/* Cadence. How the words arrive. A headline rises word by word out of its own line as the scroll
   brings it in, and the numbers in the copy count up to their value. Both follow the scroll, so
   they run backward as readily as forward. The timeline calls type() once per painted frame. */
window.Cadence=(()=>{
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=a=>Math.max(0,Math.min(1,a)),ease=t=>1-Math.pow(1-t,3);
  const heads=new Map(),counts=new Map();
  // Wrap each word of a chapter headline. Letters stay together, so their spacing is untouched.
  document.querySelectorAll('#passages .beat h2').forEach(h=>{
    const words=[];
    const walk=node=>Array.from(node.childNodes).forEach(ch=>{
      if(ch.nodeType===3){
        const frag=document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(part=>{
          if(!part)return;
          if(/^\s+$/.test(part)){frag.appendChild(document.createTextNode(' '));return}
          const w=document.createElement('span'),inner=document.createElement('span');
          w.className='w';inner.className='wi';inner.textContent=part;w.appendChild(inner);
          frag.appendChild(w);words.push(inner);
        });
        ch.replaceWith(frag);
      }else if(ch.nodeType===1&&ch.tagName!=='BR')walk(ch);
    });
    walk(h);
    heads.set(h,words);
  });
  document.querySelectorAll('#passages .beat [data-count]').forEach(el=>{
    const line=el.closest('.words>*,.legend>*');
    if(!line)return;
    if(!counts.has(line))counts.set(line,[]);
    counts.get(line).push({el,to:+el.dataset.count,shown:+el.dataset.count});
  });
  function type(n,d,block,lines){
    if(still)return;
    for(const line of lines){
      const words=heads.get(line),nums=counts.get(line);
      if(!words&&!nums)continue;
      const o=line.style.opacity,a=o===''?1:+o;
      if(words){
        // Words rise in. On the way out the whole block leaves together, as it always has.
        const m=words.length;
        for(let i=0;i<m;i++){
          const local=a>=1||d>=0?1:clamp(a*2.1-i/Math.max(1,m-1)*1.1);
          words[i].style.transform=local>=1?'':'translateY('+((1-ease(local))*104).toFixed(1)+'%)';
        }
      }
      if(nums){
        const k=d<0?ease(clamp(a*1.2)):1;
        for(const q of nums){const v=Math.round(q.to*k);if(v!==q.shown){q.shown=v;q.el.textContent=v}}
      }
    }
  }
  return {type,chapter(){}};
})();
