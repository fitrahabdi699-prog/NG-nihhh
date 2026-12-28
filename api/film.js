const fs = require('fs');
const path = require('path');
const base = (process.env.SITE_URL || 'https://nonton-gratis-film.vercel.app').replace(/\/$/,'');
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100) || 'detail';
module.exports = async (req,res) => {
 const {type,id}=req.query;
 if (!['movie','tv'].includes(type)||!/^\d+(?:-[a-z0-9-]+)?$/.test(String(id))) return res.status(404).send('Not found');
 const num=String(id).split('-')[0];
 try {
  if(!process.env.TMDB_API_KEY) return res.status(503).send('TMDB_API_KEY not configured');
  const u=new URL(`https://api.themoviedb.org/3/${type}/${num}`); u.searchParams.set('api_key',process.env.TMDB_API_KEY); u.searchParams.set('language','id-ID');
  const r=await fetch(u,{signal:AbortSignal.timeout(8000)}); if(r.status===404) return res.status(404).send('Not found'); if(!r.ok) throw Error('upstream');
  const d=await r.json(); const name=d.title||d.name; if(!name) return res.status(404).send('Not found');
  const url=`${base}/${type==='movie'?'film':'series'}/${num}-${slug(name)}`;
  if(String(id)!==`${num}-${slug(name)}`) return res.redirect(301,url);
  let html=fs.readFileSync(path.join(process.cwd(),'index.html'),'utf8');
  const title=`${name} — Detail ${type==='movie'?'Film':'Series'} | NG Nonton`;
  const desc=(d.overview||`Informasi ${type==='movie'?'film':'series'} ${name} di NG Nonton.`).slice(0,155);
  html=html.replace(/<title>.*?<\/title>/s,`<title>${esc(title)}</title>`)
   .replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${esc(url)}">`)
   .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${esc(desc)}">`)
   .replace(/<meta property="og:title"[^>]*>/,`<meta property="og:title" content="${esc(title)}">`)
   .replace(/<meta property="og:description"[^>]*>/,`<meta property="og:description" content="${esc(desc)}">`)
   .replace(/<meta property="og:url"[^>]*>/,`<meta property="og:url" content="${esc(url)}">`)
   .replace(/<link rel="stylesheet" href="style.css"/, '<link rel="stylesheet" href="/style.css"');
  const image=d.backdrop_path?`https://image.tmdb.org/t/p/w1280${d.backdrop_path}`:`${base}/logo.png`;
  html=html.replace(/<meta property="og:image"[^>]*>/,`<meta property="og:image" content="${image}">`)
   .replace(/<meta name="twitter:title"[^>]*>/,`<meta name="twitter:title" content="${esc(title)}">`)
   .replace(/<meta name="twitter:description"[^>]*>/,`<meta name="twitter:description" content="${esc(desc)}">`)
   .replace(/<meta name="twitter:image"[^>]*>/,`<meta name="twitter:image" content="${image}">`);
  // All relative assets must resolve from the site root on nested URLs.
  html=html.replace('<head>','<head><base href="/">');
  const schema={'@context':'https://schema.org','@type':type==='movie'?'Movie':'TVSeries',name,description:d.overview||'',url};
  html=html.replace('</head>',`<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script></head>`);
  html=html.replace('<body>',`<body><section class="seo-detail" style="padding:1rem"><h1>${esc(name)}</h1><p>${esc(d.overview||'')}</p></section>`);
  res.setHeader('Content-Type','text/html; charset=utf-8'); res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400'); return res.status(200).send(html);
 } catch { return res.status(502).send('Unable to load film details'); }
};
