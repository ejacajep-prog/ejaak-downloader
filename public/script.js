const PL = [
  { id: 'applemusic', n: 'Apple Music', i: 'applemusic', re: /music\.apple\.com/i },
  { id: 'instagram', n: 'Instagram', i: 'instagram', re: /instagram\.com/i },
  { id: 'facebook', n: 'Facebook', i: 'facebook', re: /facebook\.com|fb\.watch|fb\.com/i },
  { id: 'tiktok', n: 'TikTok', i: 'tiktok', re: /tiktok\.com/i },
  { id: 'capcut', n: 'CapCut', i: 'capcut', re: /capcut\.com/i },
  { id: 'spotify', n: 'Spotify', i: 'spotify', re: /spotify\.com|spotify\.link/i },
  { id: 'spotify2', n: 'Spotify V2', i: 'spotify', re: null },
  { id: 'mediafire', n: 'MediaFire', i: 'mediafire', re: /mediafire\.com/i },
  { id: 'pinterest', n: 'Pinterest', i: 'pinterest', re: /pinterest\.|pin\.it/i },
];
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = (u) => (/^https?:\/\//i.test(u) ? u : '#');
let sel = null;

function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 3500);
}

// Grid platform
$('#grid').innerHTML = PL.map((p) => `<button class="card" data-id="${p.id}"><img src="https://cdn.simpleicons.org/${p.i}/000" alt="" onerror="this.style.visibility='hidden'">${p.n}</button>`).join('');
$('#grid').addEventListener('click', (e) => {
  const b = e.target.closest('.card'); if (!b) return;
  select(sel === b.dataset.id ? null : b.dataset.id);
  if (sel) $('#url').focus();
});
function select(id) {
  sel = id;
  document.querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c.dataset.id === id));
  updateDetect();
}
function detect(u) { return PL.find((p) => p.re && p.re.test(u)); }
function updateDetect() {
  const v = $('#url').value.trim(), d = $('#detect'), found = detect(v);
  if (found && !(sel === 'spotify2' && found.id === 'spotify')) select_quiet(found.id);
  const cur = PL.find((p) => p.id === sel);
  d.textContent = cur ? 'Platform: ' + cur.n : v ? 'Platform tidak dikenali' : 'Platform: belum terdeteksi';
  d.classList.toggle('ok', !!cur);
}
function select_quiet(id) { sel = id; document.querySelectorAll('.card').forEach((c) => c.classList.toggle('on', c.dataset.id === id)); }
$('#url').addEventListener('input', updateDetect);

$('#paste').onclick = async () => {
  try { $('#url').value = (await navigator.clipboard.readText()).trim(); updateDetect(); toast('Link ditempel.'); }
  catch { toast('Izin clipboard ditolak. Tempel manual di kolom.', true); }
};
$('#refresh').onclick = (e) => {
  e.currentTarget.classList.add('spin'); setTimeout(() => e.currentTarget.classList.remove('spin'), 600);
  $('#url').value = ''; select(null); closeModal(); toast('Form direset.');
};
$('#burger').onclick = () => $('#menu').classList.toggle('open');
$('#menu').onclick = () => $('#menu').classList.remove('open');

// Download
$('#go').onclick = async () => {
  const url = $('#url').value.trim();
  if (!url) return toast('Tempel link dulu.', true);
  try { new URL(url); } catch { return toast('Link tidak valid. Pastikan diawali https://', true); }
  if (!sel) return toast('Platform tidak dikenali. Pilih salah satu platform di bawah.', true);
  const btn = $('#go');
  btn.disabled = true; btn.classList.add('loading');
  try {
    const r = await fetch('/api/download', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform: sel, url }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.message || 'Server sedang sibuk, silakan coba lagi.');
    show(d); toast('Berhasil! Media siap diunduh.');
  } catch (e) { toast(e.message || 'Server sedang sibuk, silakan coba lagi.', true); }
  finally { btn.disabled = false; btn.classList.remove('loading'); }
};
$('#url').addEventListener('keydown', (e) => e.key === 'Enter' && $('#go').click());

// Hasil
function show(d) {
  const images = d.items.filter((i) => i.type === 'image'), others = d.items.filter((i) => i.type !== 'image');
  const thumb = d.thumbnail || (images[0] && images[0].url);
  const pv = d.preview ? (d.preview.type === 'audio' ? `<audio controls preload="none" src="${esc(safe(d.preview.url))}"></audio>` : `<video controls preload="metadata" playsinline src="${esc(safe(d.preview.url))}"></video>`) : '';
  const btn = (i) => `<a class="dl" href="${esc(safe(i.url))}" target="_blank" rel="noopener noreferrer" download>⬇ ${esc(i.label)}</a>`;
  $('#sheet').className = 'sheet' + (d.platform === 'spotify2' ? ' v2' : '');
  $('#sheet').innerHTML = `
    <div class="res-top">${thumb ? `<img class="cover" alt="" src="${esc(safe(thumb))}" onload="this.classList.add('loaded')" onerror="this.remove()">` : ''}
      <div class="res"><h3>${esc(d.title || 'Media')}</h3><div class="chips">${(d.info || []).map((x) => `<span>${esc(x)}</span>`).join('')}</div></div></div>
    ${pv}
    ${images.length ? `<div class="gal">${images.map((i) => `<figure><img loading="lazy" alt="" src="${esc(safe(i.thumb || i.url))}">${btn(i)}</figure>`).join('')}</div>` : ''}
    ${others.length ? `<div class="dls">${others.map(btn).join('')}</div>` : ''}
    <div class="row"><button class="btn" id="copy">Copy source URL</button><button class="btn" id="close">Tutup</button></div>`;
  $('#copy').onclick = () => navigator.clipboard.writeText(d.source).then(() => toast('Link disalin.'), () => toast('Gagal menyalin.', true));
  $('#close').onclick = closeModal;
  $('#modal').hidden = false;
}
function closeModal() { $('#modal').hidden = true; $('#sheet').innerHTML = ''; }
$('#modal').addEventListener('click', (e) => e.target.id === 'modal' && closeModal());
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeModal());

// Scroll reveal
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: .12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
