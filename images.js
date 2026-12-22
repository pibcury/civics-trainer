// Photos: looked up once from Wikipedia (each article's lead picture), then remembered on this device.
window.CONTAIN=[18,20,22,25,28,31,39,41,57,68,77,96,97];
window.loadImages=async function(all,done){
  const KEY="civics-photos-3",api="https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=960&pilimit=50&titles=";
  try{window.IMAGES=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){window.IMAGES={}}
  if(Object.keys(window.IMAGES).length>=95)return;
  const out={};
  try{
    for(let i=0;i<all.length;i+=50){
      const part=all.slice(i,i+50),{query:q}=await(await fetch(api+encodeURIComponent(part.map(x=>x.topic).join("|")))).json(),to={},pages={};
      for(const r of[...(q.normalized||[]),...(q.redirects||[])])to[r.from]=r.to;
      for(const p of Object.values(q.pages))pages[p.title]=p.thumbnail&&p.thumbnail.source;
      for(const x of part){let t=x.topic;t=to[t]||t;t=to[t]||t;if(pages[t])out[x.n]=pages[t].split("?")[0]}
    }
    window.IMAGES=out;localStorage.setItem(KEY,JSON.stringify(out));done();
  }catch(e){/* offline: the app shows emoji until next time */}
};
