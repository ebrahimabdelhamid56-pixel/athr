const crypto = require('crypto');
const hash = (s) => crypto.createHash('sha256').update(String(s)).digest();

// الكود اللي بيتضاف في آخر index.html
function patch() {
  // بعد الرمز، القفل يفتح صفحة الأدمن
  window.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.lockbox button');
    if (!b || b.previousElementSibling.value !== PIN) return;
    e.stopImmediatePropagation();
    location.href = '/admin.html?v=2';
  }, true);
  // صور المشايخ
  const key = (n) => plain(n || '').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^\s*(ال)?شيخ\s+/, '').replace(/\s+/g, ' ').trim();
  let mine = {};
  const apply = () => {
    const pics = get('shpics', {});
    for (const n in mine) pics[key(n)] = { url: mine[n] };
    set('shpics', pics);
    $('app').append(document.createTextNode(''));
  };
  const f = window.fetch.bind(window);
  window.fetch = async (u, o) => {
    const r = await f(u, o);
    if (String(u).includes('/rest/v1/lessons?order')) apply();
    return r;
  };
  f('/sheikhs.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then((j) => { mine = j; apply(); }).catch(() => {});
}
const MARK = '/* أثر: القفل يفتح الأدمن */';

module.exports = async (req, res) => {
  const { GITHUB_TOKEN, GITHUB_REPO, ADMIN_PASSWORD } = process.env;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!GITHUB_TOKEN || !GITHUB_REPO || !ADMIN_PASSWORD) return res.status(500).json({ error: 'متغيرات ناقصة' });
  const { password, action, oldUrl, lesson, name, image } = req.body || {};
  if (!crypto.timingSafeEqual(hash(password), hash(ADMIN_PASSWORD))) return res.status(401).json({ error: 'الباسورد غلط' });

  const url = (p) => `https://api.github.com/repos/${GITHUB_REPO}/contents/${p}`;
  const headers = { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'athr-admin' };
  async function read(path) {
    const r = await fetch(url(path), { headers });
    if (r.status === 404) return {};
    if (!r.ok) throw new Error('GitHub read ' + r.status);
    const file = await r.json();
    let text = Buffer.from(file.content, 'base64').toString('utf8');
    if (!text && file.size) {
      const raw = await fetch(url(path), { headers: { ...headers, Accept: 'application/vnd.github.raw+json' } });
      if (!raw.ok) throw new Error('GitHub read ' + raw.status);
      text = await raw.text();
    }
    return { text, sha: file.sha };
  }
  async function write(path, content, sha) {
    const r = await fetch(url(path), { method: 'PUT', headers, body: JSON.stringify({ message: 'admin: ' + action, content: content.toString('base64'), sha }) });
    if (!r.ok) throw new Error('GitHub write ' + r.status);
  }

  try {
    if (action === 'install') {
      const page = await read('index.html');
      if (page.text.includes(MARK)) return res.status(200).json({ ok: true });
      const at = page.text.lastIndexOf('</body>');
      if (at < 0) throw new Error('index.html ناقص');
      const code = `<script>\n${MARK}\n(${patch.toString()})();\n</script>\n`;
      await write('index.html', Buffer.from(page.text.slice(0, at) + code + page.text.slice(at)), page.sha);
      return res.status(200).json({ ok: true });
    }
    if (action === 'photo') {
      if (!name || !image) return res.status(400).json({ error: 'اختار الشيخ والصورة' });
      const path = `sheikhs/${Date.now()}.jpg`;
      await write(path, Buffer.from(image, 'base64'));
      const map = await read('sheikhs.json');
      const pics = map.text ? JSON.parse(map.text) : {};
      pics[name] = '/' + path;
      await write('sheikhs.json', Buffer.from(JSON.stringify(pics, null, 1)), map.sha);
      return res.status(200).json({ ok: true });
    }

    const file = await read('lessons.json');
    if (!file.text) throw new Error('lessons.json مش موجود');
    const lessons = JSON.parse(file.text);
    if (action === 'list') return res.status(200).json(lessons);

    let clean;
    if (action === 'add' || action === 'edit') {
      const { title, descr, url: link } = lesson || {};
      if (!title || !descr || !/^https:\/\/(youtu\.be|(www\.|m\.)?youtube\.com)\//.test(link))
        return res.status(400).json({ error: 'بيانات الدرس ناقصة أو الرابط غلط' });
      clean = { title, descr, url: link };
    }
    const i = lessons.findIndex((l) => l.url === oldUrl);
    if (action === 'add') {
      if (lessons.some((l) => l.url === clean.url)) return res.status(409).json({ error: 'الدرس موجود قبل كده' });
      lessons.unshift(clean);
    } else if (action === 'edit' && i !== -1) lessons[i] = clean;
    else if (action === 'delete' && i !== -1) lessons.splice(i, 1);
    else return res.status(400).json({ error: 'طلب غير صحيح' });

    await write('lessons.json', Buffer.from('[\n' + lessons.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n'), file.sha);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};