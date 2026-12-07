// Vercel Serverless Function: forwards landing page leads (#contact) to Telegram.
// Required Vercel Environment Variables:
//   TELEGRAM_BOT_TOKEN — token from @BotFather
//   TELEGRAM_CHAT_ID   — your user/group/channel chat ID (e.g. from @userinfobot)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const contact = String(body.contact ?? '').trim();
  const source = String(body.source ?? 'Лендинг WMS').trim();

  if (!contact || contact.length > 120) {
    return res.status(400).json({ ok: false, error: 'Укажите почту или Telegram-ник' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return res.status(503).json({ ok: false, error: 'Telegram-бот ещё не настроен в переменных окружения' });
  }

  const text = [
    '🏀 <b>Новая заявка · WMS</b>',
    `<b>Контакт:</b> ${escapeHtml(contact)}`,
    `<b>Источник:</b> ${escapeHtml(source)}`,
    `<b>Время:</b> ${new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Almaty' })} (Almaty)`,
  ].join('\n');

  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    const data = await r.json();
    if (!r.ok || !data.ok) {
      return res.status(502).json({ ok: false, error: 'Ошибка отправки в Telegram' });
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ ok: false, error: 'Нет связи с Telegram API' });
  }
}

function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}
