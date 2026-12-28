const base=(process.env.SITE_URL || 'https://nonton-gratis-film.vercel.app').replace(/\/$/,'');
const slug=s=>String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)||'detail';
module.exports=async(req,res)=>{
 if(!process.env.TMDB_API_KEY) return res.status(503).send('TMDB_API_KEY not configured');
 try {
 const urls=new Set([base+'/']);
 const jobs=[];
 for(const type of ['movie','tv']) for(let page=1;page<=5;page++) jobs.push((async()=>{
  const u=new URL(`https://api.themoviedb.org/3/${type}/popular`); u.searchParams.set('api_key',process.env.TMDB_API_KEY);u.searchParams.set('language','id-ID');u.searchParams.set('page',page);
  const r=await fetch(u,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('upstream');const d=await r.json();
  for(const x of d.results||[]) if(x.id&&(x.title||x.name)) urls.add(`${base}/${type==='movie'?'film':'series'}/${x.id}-${slug(x.title||x.name)}`);
 })());
 await Promise.all(jobs);res.setHeader('Content-Type','application/xml; charset=utf-8');res.setHeader('Cache-Control','public, s-maxage=86400');return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...urls].map(u=>`<url><loc>${u}</loc></url>`).join('')}</urlset>`);
 }catch{return res.status(502).send('Sitemap unavailable');}
};
