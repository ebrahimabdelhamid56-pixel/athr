// بحث جوه صفحة الشيخ في التطبيق
function search() {
  const norm = (s) => plain(s).replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().trim();
  new MutationObserver(() => {
    const app = $('app');
    const back = app.querySelector('.shback');
    let q = app.querySelector('.lsq');
    if (!back) { if (q) q.remove(); return; }
    if (q) return;
    q = document.createElement('input');
    q.className = 'lsq';
    q.placeholder = '🔎 ابحث في دروس الشيخ...';
    back.after(q);
    q.oninput = () => {
      const w = norm(q.value);
      app.querySelectorAll('.card').forEach((c) => {
        if (c.hidden || !c.querySelector('iframe,video')) return;
        c.style.display = w.length < 2 || norm(c.textContent).includes(w) ? '' : 'none';
      });
    };
    back.addEventListener('click', () => app.querySelectorAll('.card').forEach((c) => (c.style.display = '')));
  }).observe(document.body, { childList: true, subtree: true });
}
const MARK = '/* أثر: بحث الدروس */';

module.exports = async (req, res) => {
  const { GITHUB_TOKEN, GITHUB_REPO, ADMIN_PASSWORD, YOUTUBE_API_KEY } = process.env;
  const { password, action, channel, sheikh, count } = req.body || {};
  if (req.method !== 'POST' || !ADMIN_PASSWORD || password !== ADMIN_PASSWORD)
    return res.status(401).json({ error: 'الباسورد غلط' });

  const json = async (r, what) => {
    const t = await r.text();
    try { if (r.ok) return JSON.parse(t); } catch {}
    throw new Error(`${what} (${r.status}) ${t.slice(0, 150) || 'رد فاضي'}`);
  };
  const url = (p) => `https://api.github.com/repos/${GITHUB_REPO}/contents/${p}`;
  const headers = { Authorization: `Bearer ${GITHUB_TOKEN}`, 'User-Agent': 'athr' };
  const read = async (p) => {
    const { sha } = await json(await fetch(url(p), { headers }), 'قراءة ' + p);
    const raw = await fetch(url(p), { headers: { ...headers, Accept: 'application/vnd.github.raw+json' } });
    if (!raw.ok) throw new Error('قراءة ' + p + ' ' + raw.status);
    return { sha, text: await raw.text() };
  };
  const write = async (p, text, sha) => {
    const r = await fetch(url(p), { method: 'PUT', headers, body: JSON.stringify({
      message: 'admin', sha, content: Buffer.from(text).toString('base64') }) });
    if (!r.ok) throw new Error('حفظ ' + p + ' ' + r.status);
  };
  const save = (list, sha) => write('lessons.json', '[\n' + list.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n', sha);

  try {
    if (action === 'search') {
      const { text, sha } = await read('index.html');
      const at = text.lastIndexOf('</body>');
      if (at < 0) throw new Error('index.html ناقص');
      if (!text.includes(MARK))
        await write('index.html', text.slice(0, at) + `<script>\n${MARK}\n(${search.toString()})();\n</script>\n` + text.slice(at), sha);
      return res.status(200).json({ count: 1 });
    }

    if (!sheikh) throw new Error('اختار الشيخ');
    const file = await read('lessons.json');
    const old = JSON.parse(file.text);

    if (action === 'purge') {
      const mine = old.map((l, i) => (l.title === sheikh ? i : -1)).filter((i) => i >= 0);
      const drop = new Set(mine.slice(-(Number(count) || mine.length)));
      await save(old.filter((_, i) => !drop.has(i)), file.sha);
      return res.status(200).json({ count: drop.size });
    }

    const handle = String(channel).match(/@[\w.-]+/)?.[0];
    if (!handle) throw new Error('رابط القناة لازم يكون فيه @');
    const yt = async (path) =>
      json(await fetch(`https://www.googleapis.com/youtube/v3/${path}&key=${YOUTUBE_API_KEY}`), 'يوتيوب');
    const ch = await yt(`channels?part=contentDetails&forHandle=${handle}`);
    const list = ch.items?.[0]?.contentDetails.relatedPlaylists.uploads;
    if (!list) throw new Error('القناة مش موجودة');
    const videos = [];
    let page = '';
    do {
      const d = await yt(`playlistItems?part=snippet&maxResults=50&playlistId=${list}&pageToken=${page}`);
      videos.push(...d.items.map((i) => i.snippet));
      page = d.nextPageToken || '';
    } while (page);
    const fresh = videos
      .filter((v) => !['Private video', 'Deleted video'].includes(v.title))
      .filter((v) => !old.some((l) => l.url.includes(v.resourceId.videoId)))
      .map((v) => ({ title: sheikh, descr: v.title, url: 'https://youtu.be/' + v.resourceId.videoId }));
    if (fresh.length) await save([...fresh, ...old], file.sha);
    res.status(200).json({ count: fresh.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};