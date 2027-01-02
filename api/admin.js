const crypto = require('crypto');

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest();

module.exports = async (req, res) => {
  const { GITHUB_TOKEN, GITHUB_REPO, ADMIN_PASSWORD } = process.env;
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!GITHUB_TOKEN || !GITHUB_REPO || !ADMIN_PASSWORD)
    return res.status(500).json({ error: 'متغيرات ناقصة' });

  const { password, action, oldUrl, lesson } = req.body || {};
  if (!crypto.timingSafeEqual(hash(password), hash(ADMIN_PASSWORD)))
    return res.status(401).json({ error: 'الباسورد غلط' });

  const api = `https://api.github.com/repos/${GITHUB_REPO}/contents/lessons.json`;
  const headers = {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'athr-admin'
  };

  try {
    const get = await fetch(api, { headers });
    if (!get.ok) throw new Error('GitHub read ' + get.status);
    const file = await get.json();
    const lessons = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));

    if (action === 'list') return res.status(200).json(lessons);

    let clean;
    if (action === 'add' || action === 'edit') {
      const { title, descr, url } = lesson || {};
      if (!title || !descr || !/^https:\/\/(youtu\.be|(www\.)?youtube\.com)\//.test(url))
        return res.status(400).json({ error: 'بيانات الدرس ناقصة أو الرابط غلط' });
      clean = { title, descr, url };
    }

    const i = lessons.findIndex((l) => l.url === oldUrl);
    if (action === 'add') {
      if (lessons.some((l) => l.url === clean.url))
        return res.status(409).json({ error: 'الدرس موجود قبل كده' });
      lessons.push(clean);
    } else if ((action === 'edit' || action === 'delete') && i !== -1) {
      if (action === 'edit') lessons[i] = clean;
      else lessons.splice(i, 1);
    } else {
      return res.status(400).json({ error: 'طلب غير صحيح' });
    }

    const text = '[\n' + lessons.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n';
    const put = await fetch(api, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: `admin: ${action} lesson`,
        content: Buffer.from(text, 'utf8').toString('base64'),
        sha: file.sha
      })
    });
    if (!put.ok) throw new Error('GitHub write ' + put.status);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};