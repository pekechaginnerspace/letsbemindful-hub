// Φόρμα επικοινωνίας letsbemindful.gr → email στο info@ μέσω Resend.
// Χρειάζεται τη μεταβλητή περιβάλλοντος RESEND_API_KEY στο Vercel.

const TOPICS = [
  'Γενική ερώτηση',
  'Ψυχοθεραπεία / συμβουλευτική',
  'Εκπαίδευση (ΕεΝΘΕΣΥ / mindgarden)',
  'mymind',
  'zenous / οργανισμοί',
  'Retreats & Workshops',
  'Συνεργασία / Τύπος',
];
const ALLOWED_ORIGINS = ['https://letsbemindful.gr', 'https://www.letsbemindful.gr'];
const TO = 'info@letsbemindful.gr';
const FROM = 'Φόρμα letsbemindful.gr <no-reply@letsbemindful.gr>';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, max) => (typeof s === 'string' ? s.trim().slice(0, max) : '');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method' });
  }
  const origin = req.headers.origin || '';
  if (origin && !ALLOWED_ORIGINS.includes(origin) && !origin.endsWith('.vercel.app')) {
    return res.status(403).json({ ok: false, error: 'origin' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // Παγίδες για bots: κρυφό πεδίο και πολύ γρήγορη υποβολή
  if (body.website) return res.status(200).json({ ok: true });
  const elapsed = Number(body.elapsed) || 0;
  if (elapsed > 0 && elapsed < 3000) return res.status(200).json({ ok: true });

  const name = clean(body.name, 100);
  const email = clean(body.email, 200);
  const topic = clean(body.topic, 100);
  const message = clean(body.message, 5000);
  const consent = body.consent === true;

  const errors = [];
  if (!name) errors.push('name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('email');
  if (!TOPICS.includes(topic)) errors.push('topic');
  if (message.length < 10) errors.push('message');
  if (!consent) errors.push('consent');
  if (errors.length) return res.status(400).json({ ok: false, error: 'validation', fields: errors });

  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(500).json({ ok: false, error: 'config' });

  const html = `
    <div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#20211E">
      <p style="margin:0 0 12px"><strong>Νέο μήνυμα από τη φόρμα του letsbemindful.gr</strong></p>
      <table style="border-collapse:collapse;margin-bottom:16px">
        <tr><td style="padding:4px 12px 4px 0;color:#5B5D57">Όνομα</td><td>${esc(name)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#5B5D57">Email</td><td>${esc(email)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#5B5D57">Θέμα</td><td>${esc(topic)}</td></tr>
      </table>
      <div style="white-space:pre-wrap;border-left:3px solid #3391A4;padding-left:12px">${esc(message)}</div>
      <p style="margin-top:20px;font-size:12px;color:#5B5D57">Πατήστε «Απάντηση» για να απαντήσετε απευθείας στον αποστολέα.</p>
    </div>`;
  const text = `Νέο μήνυμα από τη φόρμα του letsbemindful.gr\n\nΌνομα: ${name}\nEmail: ${email}\nΘέμα: ${topic}\n\n${message}\n`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: email,
        subject: `[Φόρμα site] ${topic} — ${name}`,
        html,
        text,
      }),
    });
    if (!r.ok) {
      console.error('resend', r.status, await r.text());
      return res.status(502).json({ ok: false, error: 'send' });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('resend exception', e);
    return res.status(502).json({ ok: false, error: 'send' });
  }
};
