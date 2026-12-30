// Find a public Dailymotion video by title. Only use videos permitted for embedding.
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
async function getJSON(url) {
 const r = await fetch(url,{signal:AbortSignal.timeout(6500)});
 if(!r.ok) throw Error('Upstream unavailable');
 return r.json();
}
module.exports = async (req,res) => {
 res.setHeader('Cache-Control','no-store');
 if(req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
 const {type,id,season,episode}=req.query;
 const num=v=>typeof v==='string' && /^[1-9]\d{0,9}$/.test(v);
 if(!['movie','tv'].includes(type)||!num(id)||(type==='tv'&&(!num(season)||!num(episode)))) return res.status(400).json({error:'Invalid request'});
 if(!process.env.TMDB_API_KEY) return res.status(503).json({error:'TMDB not configured'});
 try {
  const u=new URL(`https://api.themoviedb.org/3/${type}/${id}`);
  u.searchParams.set('api_key',process.env.TMDB_API_KEY);
  u.searchParams.set('language','en-US');
  const d=await getJSON(u);
  const titles=[d.original_title,d.title,d.original_name,d.name].filter(Boolean);
  const names=[...new Set(titles.map(norm).filter(Boolean))];
  if(!names.length) return res.status(404).json({error:'Title unavailable'});
  const year=String(d.release_date||d.first_air_date||'').slice(0,4);
  const query=type==='tv'?`${titles[0]} S${String(season).padStart(2,'0')}E${String(episode).padStart(2,'0')}`:titles[0];
  const search=new URL('https://api.dailymotion.com/videos');
  search.searchParams.set('search',query);
  search.searchParams.set('fields','id,title,duration,allow_embed');
  search.searchParams.set('limit','50');
  const data=await getJSON(search);
  const candidates=(Array.isArray(data.list)?data.list:[]).filter(v=>{
   if(!/^[a-zA-Z0-9]{6,10}$/.test(v.id||'')||v.allow_embed===false) return false;
   const t=norm(v.title);
   if(type==='tv') {
    const s=Number(season), e=Number(episode);
    const markers=[`s${String(s).padStart(2,'0')}e${String(e).padStart(2,'0')}`,`s${s}e${e}`,`season ${s} episode ${e}`,`season ${s} ep ${e}`,`s${s} e${e}`,`s${String(s).padStart(2,'0')} e${String(e).padStart(2,'0')}`];
    return names.some(n=>markers.some(m=>t===`${n} ${m}`||t===`${n} ${m} ${year}`));
   }
   return names.some(n=>t===n||t===`${n} ${year}`||t===`${n} full movie`||t===`${n} ${year} full movie`);
  });
  // Prefer a longer match; this is a heuristic, not a guarantee of a full film.
  candidates.sort((a,b)=>(b.duration||0)-(a.duration||0));
  if(!candidates.length) return res.status(404).json({error:'No matching video'});
  return res.status(200).json({url:`https://www.dailymotion.com/embed/video/${candidates[0].id}`,name:'Dailymotion'});
 } catch {return res.status(502).json({error:'Search unavailable'});}
};
