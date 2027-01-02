module.exports = async (req, res) => {
  const { GITHUB_TOKEN, GITHUB_REPO, ADMIN_PASSWORD, YOUTUBE_API_KEY } = process.env;
  const { password, channel, sheikh } = req.body || {};
  if (req.method !== 'POST' || !ADMIN_PASSWORD || password !== ADMIN_PASSWORD)
    return res.status(401).json({ error: 'الباسورد غلط' });
  const handle = String(channel).match(/@[\w.-]+/)?.[0];
  if (!handle || !sheikh) return res.status(400).json({ error: 'اختار الشيخ وحط رابط القناة' });

  const yt = async (path) => {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}&key=${YOUTUBE_API_KEY}`);
    if (!r.ok) throw new Error('YouTube ' + r.status);
    return r.json();
  };
  try {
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

    const api = `https://api.github.com/repos/${GITHUB_REPO}/contents/lessons.json`;
    const headers = { Authorization: `Bearer ${GITHUB_TOKEN}`, 'User-Agent': 'athr' };
    const get = await fetch(api, { headers });
    if (!get.ok) throw new Error('GitHub ' + get.status);
    const file = await get.json();
    const old = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
    const fresh = videos
      .filter((v) => !['Private video', 'Deleted video'].includes(v.title))
      .filter((v) => !old.some((l) => l.url.includes(v.resourceId.videoId)))
      .map((v) => ({ title: sheikh, descr: v.title, url: 'https://youtu.be/' + v.resourceId.videoId }));
    if (fresh.length) {
      const text = '[\n' + [...fresh, ...old].map((l) => JSON.stringify(l)).join(',\n') + '\n]\n';
      const put = await fetch(api, { method: 'PUT', headers, body: JSON.stringify({
        message: 'admin: import', sha: file.sha, content: Buffer.from(text).toString('base64') }) });
      if (!put.ok) throw new Error('GitHub ' + put.status);
    }
    res.status(200).json({ count: fresh.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};