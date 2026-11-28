// Proxy ke NexaDev + normalisasi JSON. Bisa dipakai Express maupun Vercel Function.
const BASE = 'https://api.nexadev.my.id';
const FAIL = 'Server sedang sibuk, silakan coba lagi.';

// Endpoint Facebook belum disebut di dokumentasi: ubah lewat env NEXADEV_FACEBOOK_ENDPOINT.
const CFG = {
  applemusic: { ep: '/api/applemusic', host: /(^|\.)music\.apple\.com$/ },
  instagram: { ep: '/api/sanapsave', host: /(^|\.)instagram\.com$/ },
  facebook: { ep: process.env.NEXADEV_FACEBOOK_ENDPOINT || '/api/sanapsave', host: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/ },
  tiktok: { ep: '/api/snaptik/', host: /(^|\.)tiktok\.com$/ },
  capcut: { ep: '/api/capcut', host: /(^|\.)capcut\.com$/ },
  spotify: { ep: '/api/spotify', host: /(^|\.)(spotify\.com|spotify\.link)$/ },
  spotify2: { ep: '/api/spotify', host: /(^|\.)(spotify\.com|spotify\.link)$/, parser: 'spotify' },
  mediafire: { ep: '/api/mediafire', host: /(^|\.)mediafire\.com$/ },
  pinterest: { ep: '/api/pin', host: /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/ },
};

const U = (x) => (typeof x === 'string' ? x : x && (x.url || x.src || x.link || x.download || x.href)) || null;
const SNAP = (j) => {
  const m = j.media || {}, items = [], meta = j.meta || {};
  ['video', 'image', 'audio', 'other'].forEach((k) =>
    (m[k] || []).forEach((x, i) => {
      const url = U(x); if (!url) return;
      items.push({ type: k === 'other' ? 'file' : k, label: `Download ${k} ${i + 1}${x && x.quality ? ' (' + x.quality + ')' : ''}`, url, thumb: (x && x.thumbnail) || (k === 'image' ? url : null) });
    }));
  if (!items.length) (j.links || []).forEach((x, i) => { const url = U(x); if (url) items.push({ type: 'file', label: (x && (x.label || x.type)) || `Download ${i + 1}`, url }); });
  if (!items.length && U(j.download)) items.push({ type: 'file', label: 'Download', url: U(j.download) });
  const v = items.find((i) => i.type === 'video');
  return {
    title: meta.caption || (meta.author ? 'Media dari ' + meta.author : 'Media'),
    thumbnail: (items.find((i) => i.thumb) || {}).thumb || null,
    info: [meta.author, meta.views && meta.views + ' views', meta.likes && meta.likes + ' likes', meta.duration].filter(Boolean),
    preview: v ? { type: 'video', url: v.url } : null, items,
  };
};
const PARSE = {
  applemusic: (j) => { const d = j.data || {}; return { title: d.title, thumbnail: d.thumbnail, source: d.source, info: [d.album, d.published, d.audio && d.audio.size].filter(Boolean), preview: d.preview ? { type: 'audio', url: d.preview } : null, items: d.audio && d.audio.url ? [{ type: 'audio', label: 'Download MP3', url: d.audio.url }] : [] }; },
  instagram: SNAP, facebook: SNAP,
  capcut: (j) => ({ title: j.caption || 'CapCut Template', info: [], items: j.data && j.data.url ? [{ type: 'video', label: 'Download Template', url: j.data.url }] : [], preview: j.data && j.data.url ? { type: 'video', url: j.data.url } : null }),
  tiktok: (j) => ({ title: j.title, thumbnail: j.thumbnail, info: [], items: (j.download_links || []).filter((l) => l.url).map((l) => ({ type: /mp3|audio/i.test(l.type) ? 'audio' : 'video', label: l.type, url: l.url })) }),
  spotify: (j) => { const d = j.data || {}; return { title: d.title, thumbnail: d.thumbnail, info: [d.artist, d.duration].filter(Boolean), preview: d.preview ? { type: 'audio', url: d.preview } : null, items: d.url ? [{ type: 'audio', label: 'Download MP3', url: d.url }] : [] }; },
  mediafire: (j) => { const d = j.data || {}; return { title: d.title, info: [d.size, d.extension, d.mime].filter(Boolean), items: d.url ? [{ type: 'file', label: 'Download File', url: d.url }] : [] }; },
  pinterest: (j) => { const a = Array.isArray(j.data) ? j.data : []; return { title: 'Pinterest Image' + (a.length > 1 ? 's' : ''), info: [a.length + ' gambar'], items: a.filter((x) => x.url).map((x, i) => ({ type: 'image', label: `Download Image${x.width ? ' (' + x.width + '×' + x.height + ')' : ''}`, url: x.url, thumb: x.url })) }; },
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' });
  const { platform, url } = req.body || {};
  const cfg = CFG[platform];
  if (!cfg) return res.status(400).json({ ok: false, message: 'Platform tidak dikenal.' });
  let u;
  try { u = new URL(String(url || '').trim()); if (!/^https?:$/.test(u.protocol)) throw 0; } catch { return res.status(400).json({ ok: false, message: 'Link tidak valid.' }); }
  if (!cfg.host.test(u.hostname)) return res.status(400).json({ ok: false, message: 'Link tidak cocok dengan platform yang dipilih.' });
  let j;
  try {
    const r = await fetch(`${BASE}${cfg.ep}?url=${encodeURIComponent(u.href)}`, { signal: AbortSignal.timeout(30000), headers: { Accept: 'application/json' } });
    j = await r.json();
  } catch { return res.status(502).json({ ok: false, message: FAIL }); }
  if (!j || j.status === false || j.ok === false) return res.status(422).json({ ok: false, message: (j && (j.message || j.error)) || FAIL });
  const d = PARSE[cfg.parser || platform](j);
  if (!d.items || !d.items.length) return res.status(422).json({ ok: false, message: 'Tidak ada media yang bisa diunduh dari link ini.' });
  res.json({ ok: true, platform, source: d.source || u.href, ...d });
};
