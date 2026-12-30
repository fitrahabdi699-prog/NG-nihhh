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

// Additional configured sources; existing six remain in their original order.
STREAM_SOURCES.movie.push(
 {name:'Sumber 7',url:id=>`https://player.cinezo.live/embed/movie/${id}`},
 {name:'Sumber 8',url:id=>`https://111movies.net/movie/${id}`},
 {name:'Sumber 9',url:id=>`https://vidbolt.xyz/movie/${id}`},
 {name:'Sumber 10',url:id=>`https://vidcore.org/embed/movie/${id}`},
 {name:'Sumber 11',url:id=>`https://vidnest.pro/movie/${id}`},
 {name:'Sumber 12',url:id=>`https://vidup.to/movie/${id}`},
 {name:'Sumber 13',url:id=>`https://cinemaos.tech/player/${id}`}
);
STREAM_SOURCES.tv.push(
 {name:'Sumber 7',url:(id,s,e)=>`https://player.cinezo.live/embed/tv/${id}/${s}/${e}`},
 {name:'Sumber 8',url:(id,s,e)=>`https://111movies.net/tv/${id}/${s}/${e}`},
 {name:'Sumber 9',url:(id,s,e)=>`https://vidbolt.xyz/tv/${id}/${s}/${e}`},
 {name:'Sumber 10',url:(id,s,e)=>`https://vidcore.org/embed/tv/${id}/${s}/${e}`},
 {name:'Sumber 11',url:(id,s,e)=>`https://vidnest.pro/tv/${id}/${s}/${e}`},
 {name:'Sumber 12',url:(id,s,e)=>`https://vidup.to/tv/${id}/${s}/${e}`},
 {name:'Sumber 13',url:(id,s,e)=>`https://cinemaos.tech/player/${id}/${s}/${e}`}
);

// Additional source requested; keep existing sources and numbering unchanged.
STREAM_SOURCES.movie.push(
 {name:'Sumber 14',url:id=>`https://vidsrc.to/embed/movie/${id}`}
);
STREAM_SOURCES.tv.push(
 {name:'Sumber 14',url:(id,s,e)=>`https://vidsrc.to/embed/tv/${id}/${s}/${e}`}
);

// Dailymotion is resolved dynamically by /api/dailymotion.
STREAM_SOURCES.movie.unshift({name:'Dailymotion'});
STREAM_SOURCES.tv.unshift({name:'Dailymotion'});


module.exports = async (req,res) => {
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
 const {type,id,season,episode,index}=req.query;
 const num=(v,max)=>typeof v==='string' && /^\d+$/.test(v) && Number(v)>0 && Number(v)<=max;
 if(!['movie','tv'].includes(type)||!num(id,9999999999)||typeof index!=='string'||!/^\d+$/.test(index)||Number(index)>=STREAM_SOURCES[type].length) return res.status(400).json({error:'Invalid request'});
 if(type==='tv'&&(!num(season,9999)||!num(episode,9999))) return res.status(400).json({error:'Invalid episode'});
 const src=STREAM_SOURCES[type][Number(index)];
 if(Number(index)===0) return require('./dailymotion')(req,res);
 const url = type==='tv'?src.url(id,season,episode):src.url(id);
 if (!url) return res.status(404).json({error:'Source not configured for this title'});
 return res.status(200).json({name:`Sumber ${Number(index)+1}`,url});
};
