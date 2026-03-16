// /api/lead.js

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '1297943907';

async function sendToTelegram(payloadText) {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error('TELEGRAM_BOT_TOKEN is not set');
  }

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  const body = {
    chat_id: TELEGRAM_CHAT_ID,
    text: payloadText,
    parse_mode: 'HTML',
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Telegram API error: ${res.status} ${text}`);
  }
}

function buildTelegramMessage(body) {
  const lines = [];

  lines.push('📨 <b>Новая заявка с сайта TsukkiStudio</b>');
  lines.push('');

  if (body.source) {
    lines.push(`<b>Источник:</b> ${escapeHtml(body.source)}`);
  }

  lines.push(`<b>Имя:</b> ${escapeHtml(body.name || '—')}`);
  lines.push(`<b>Контакт:</b> ${escapeHtml(body.phone || '—')}`);

  if (body.business) {
    lines.push(`<b>Бизнес / ниша:</b> ${escapeHtml(body.business)}`);
  }

  if (body.projectType) {
    const labelMap = {
      start: 'Простой лендинг (START)',
      pro: 'Сайт под рекламу (PRO)',
      max: 'Сложный проект / интеграции (MAX)',
      other: 'Не определился(ась)',
    };
    const label = labelMap[body.projectType] || body.projectType;
    lines.push(`<b>Тип проекта:</b> ${escapeHtml(label)}`);
  }

  if (body.budget) {
    lines.push(`<b>Бюджет:</b> ${escapeHtml(body.budget)}`);
  }

  if (body.message) {
    lines.push('');
    lines.push('<b>Сообщение:</b>');
    lines.push(escapeHtml(body.message));
  }

  lines.push('');
  lines.push(`<b>Согласие с обработкой данных:</b> ${body.consent ? 'Да' : 'Нет'}`);

  return lines.join('\n');
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function handler(req, res) {
  if (req.method && req.method.toUpperCase() !== 'POST') {
    res.statusCode = 405;
    res.setHeader && res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  try {
    let body = req.body;

    if (!body) {
      let raw = '';
      await new Promise((resolve, reject) => {
        req.on('data', (chunk) => {
          raw += chunk;
        });
        req.on('end', resolve);
        req.on('error', reject);
      });

      try {
        body = JSON.parse(raw || '{}');
      } catch (e) {
        body = {};
      }
    }

    const errors = {};

    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      errors.name = 'Имя обязательно.';
    }

    if (!body.phone || typeof body.phone !== 'string' || !body.phone.trim()) {
      errors.phone = 'Нужен контакт для связи.';
    }

    if (!body.consent) {
      errors.consent = 'Требуется согласие с обработкой данных.';
    }

    if (Object.keys(errors).length > 0) {
      res.statusCode = 400;
      res.setHeader && res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, errors }));
      return;
    }

    const msg = buildTelegramMessage({
      name: body.name,
      phone: body.phone,
      business: body.business,
      projectType: body.projectType,
      budget: body.budget,
      message: body.message,
      consent: !!body.consent,
      source: body.source,
    });

    await sendToTelegram(msg);

    res.statusCode = 200;
    res.setHeader && res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true }));
  } catch (error) {
    console.error && console.error('[lead handler error]', error);
    res.statusCode = 500;
    res.setHeader && res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'Internal server error' }));
  }
}

module.exports = handler;
module.exports.default = handler;

