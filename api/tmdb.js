// Restricted server-side TMDB proxy. Never return upstream URLs or credentials.
const allowed = [
 /^\/genre\/(movie|tv)\/list$/,
 /^\/trending\/movie\/week$/,
 /^\/(movie|tv)\/popular$/,
 /^\/movie\/(top_rated|now_playing)$/,
 /^\/(movie|tv)\/[1-9]\d{0,9}$/,
 /^\/(movie|tv)\/[1-9]\d{0,9}\/credits$/,
 /^\/(movie|tv)\/[1-9]\d{0,9}\/recommendations$/,
 /^\/(movie|tv)\/[1-9]\d{0,9}\/(videos|images)$/,
 /^\/tv\/[1-9]\d{0,9}\/season\/\d{1,4}$/,
 /^\/discover\/(movie|tv)$/,
 /^\/search\/multi$/
];
module.exports = async (req,res) => {
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 if(req.method !== 'GET') return res.status(405).json({error:'Method not allowed'});
 const {path,...params}=req.query;
 if(typeof path !== 'string' || !allowed.some(re=>re.test(path))) return res.status(400).json({error:'Invalid endpoint'});
 const permitted=new Set(['query','page','sort_by','with_genres','with_origin_country','first_air_date.lte','first_air_date_year','primary_release_year','language','include_image_language','append_to_response']);
 for(const [k,v] of Object.entries(params)) {
  if(!permitted.has(k)||typeof v!=='string'||v.length>250) return res.status(400).json({error:'Invalid parameter'});
  if(k==='page' && (!/^\d{1,3}$/.test(v)||+v<1||+v>500)) return res.status(400).json({error:'Invalid page'});
  if(k==='append_to_response' && v!=='videos') return res.status(400).json({error:'Invalid append'});
 }
 if(!process.env.TMDB_API_KEY) return res.status(503).json({error:'Service not configured'});
 try {
  const url=new URL('https://api.themoviedb.org/3'+path);
  url.searchParams.set('api_key',process.env.TMDB_API_KEY);
  url.searchParams.set('language','id-ID');
  for(const [k,v] of Object.entries(params)) url.searchParams.set(k,v);
  const newest=/^\/discover\/(movie|tv)$/.exec(path);
  if(newest && /(release|air)_date\.desc$/.test(params.sort_by||'')) {
   const field=newest[1]==='movie'?'primary_release_date':'first_air_date';
   url.searchParams.set('sort_by',field+'.desc');
   url.searchParams.set(field+'.lte',new Date().toISOString().slice(0,10));
  }
  const r=await fetch(url,{signal:AbortSignal.timeout(10000)});
  if(!r.ok) return res.status(r.status===404?404:r.status===429?429:502).json({error:'Upstream unavailable'});
  const data=await r.json();
  return res.status(200).json(data);
 } catch {return res.status(502).json({error:'Upstream unavailable'});}
};
