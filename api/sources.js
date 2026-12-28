// Public embed resolver. URLs are necessarily visible to the browser when played.
const STREAM_SOURCES = {
  movie: [
    { name: 'VidLink',     url: (id)       => `https://vidlink.pro/movie/${id}?autoplay=true` },
    { name: 'Videasy',     url: (id)       => `https://player.videasy.net/movie/${id}` },
    { name: 'VidFast',     url: (id)       => `https://vidfast.pro/movie/${id}?autoPlay=true` },
    { name: 'VidSrc',      url: (id)       => `https://vidsrc.me/embed/movie?tmdb=${id}` },
    { name: 'EmbedSu',     url: (id)       => `https://embed.su/embed/movie/${id}` },
    { name: 'MultiEmbed',  url: (id)       => `https://multiembed.mov/?video_id=${id}&tmdb=1` },
  ],
  tv: [
    { name: 'VidLink',     url: (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}?autoplay=true` },
    { name: 'Videasy',     url: (id, s, e) => `https://player.videasy.net/tv/${id}/${s}/${e}` },
    { name: 'VidFast',     url: (id, s, e) => `https://vidfast.pro/tv/${id}/${s}/${e}?autoPlay=true` },
    { name: 'VidSrc',      url: (id, s, e) => `https://vidsrc.me/embed/tv?tmdb=${id}&season=${s}&episode=${e}` },
    { name: 'EmbedSu',     url: (id, s, e) => `https://embed.su/embed/tv/${id}/${s}/${e}` },
    { name: 'MultiEmbed',  url: (id, s, e) => `https://multiembed.mov/?video_id=${id}&tmdb=1&s=${s}&e=${e}` },
  ]
};


module.exports = (req,res) => {
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
 const {type,id,season,episode,index}=req.query;
 const num=(v,max)=>typeof v==='string' && /^\d+$/.test(v) && Number(v)>0 && Number(v)<=max;
 if(!['movie','tv'].includes(type)||!num(id,9999999999)||typeof index!=='string'||!/^[0-5]$/.test(index)) return res.status(400).json({error:'Invalid request'});
 if(type==='tv'&&(!num(season,9999)||!num(episode,9999))) return res.status(400).json({error:'Invalid episode'});
 const src=STREAM_SOURCES[type][Number(index)];
 return res.status(200).json({name:src.name,url:type==='tv'?src.url(id,season,episode):src.url(id)});
};
