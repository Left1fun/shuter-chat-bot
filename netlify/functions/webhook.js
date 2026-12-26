// ============================================================
//  Бот жалоб для игры - Telegram webhook на Netlify Functions
// ============================================================

const API = "https://api.telegram.org";
const DEFAULT_OWNER_CHAT_ID = "5298905288"; // Kirill @Left1fun

function json(body, statusCode = 200) {
  return { statusCode, body: JSON.stringify(body) };
}

async function callTelegram(token, method, payload) {
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function preview(text, max = 120) {
  if (!text) return "";
  return text.length > max ? text.slice(0, max) + "…" : text;
}

function buildAuthor(from = {}) {
  const parts = [];
  if (from.first_name) parts.push(from.first_name);
  if (from.last_name) parts.push(from.last_name);
  let author = parts.join(" ") || "без имени";
  if (from.username) author += ` (@${from.username})`;
  author += ` - ID ${from.id}`;
  return author;
}

async function handleUpdate(token, update) {
  const msg = update.message || update.edited_message;
  if (!msg) return;

  const from = msg.from || {};
  const chatId = msg.chat.id;
  const ownerChat = String(
    process.env.OWNER_CHAT_ID || DEFAULT_OWNER_CHAT_ID
  ).trim();

  const text = (msg.text || "").trim();
  const isCommand = text.startsWith("/");

  // --- 1. Команды ---
  if (text.startsWith("/start")) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.start,
    });
    return;
  }

  if (text.startsWith("/help")) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.help,
    });
    return;
  }

  if (text.startsWith("/cancel")) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.cancel,
    });
    return;
  }

  // --- 2. Фото / скриншоты / документы ---
  if (!text && (msg.photo || msg.document)) {
    const caption = (msg.caption || "").trim();
    const author = buildAuthor(from);

    const fileId = msg.photo
      ? msg.photo[msg.photo.length - 1].file_id
      : msg.document.file_id;

    const ownerCaption = [
      `📩 Новая жалоба (файл)`,
      ``,
      `👤 Автор: ${author}`,
      ``,
      `💬 Подпись:`,
      caption ? caption.slice(0, 900) : "(без подписи)",
    ].join("\n");

    if (msg.photo) {
      await callTelegram(token, "sendPhoto", {
        chat_id: ownerChat,
        photo: fileId,
        caption: ownerCaption,
      });
    } else {
      await callTelegram(token, "sendDocument", {
        chat_id: ownerChat,
        document: fileId,
        caption: ownerCaption,
      });
    }

    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.thanksPhoto,
    });

    console.log(`Жалоба (файл) переслана от ${from.id}`);
    return;
  }

  // --- 3. Нетекстовые сообщения (стикеры, голосовые, видео и т.п.) ---
  if (!text) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.nonTextHint,
    });
    return;
  }

  // --- 4. Слишком короткие сообщения (не команды) ---
  if (!isCommand && text.length < 10) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.tooShort,
    });
    return;
  }

  // --- 5. Текстовая жалоба ---
  const author = buildAuthor(from);
  const safeText = text.slice(0, 4000);

  const complaint = [
    `📩 Новая жалоба`,
    ``,
    `👤 Автор: ${author}`,
    ``,
    `💬 Сообщение:`,
    safeText,
  ].join("\n");

  await callTelegram(token, "sendMessage", {
    chat_id: ownerChat,
    text: complaint,
  });

  await callTelegram(token, "sendMessage", {
    chat_id: chatId,
    text: TEXTS.thanks,
  });

  console.log(`Жалоба переслана: ${preview(text)} (от ${from.id})`);
}

// ---------- Тексты бота ----------

const TEXTS = {
  start:
    "Привет! Это бот жалоб и обратной связи.\n\n" +
    "Сюда можно написать разработчику: баг, читер, токсичный игрок, " +
    "проблема с оплатой или просто предложение.\n\n" +
    "Как писать:\n" +
    "• одним сообщением - что случилось, когда и твой ник в игре;\n" +
    "• можно приложить скриншот или фото;\n" +
    "• не нужно писать «привет» и ждать ответа - я не веду диалог, " +
    "а передаю сообщение разработчику.\n\n" +
    "Команды: /help - подсказка, /cancel - если передумал.\n" +
    "Пиши по делу 👇",

  help:
    "Что я умею:\n" +
    "• принять жалобу, баг-репорт или предложение одним сообщением;\n" +
    "• принять скриншот или фото с подписью;\n" +
    "• передать всё разработчику с твоим ником и ID.\n\n" +
    "Чего я не умею:\n" +
    "• отвечать на вопросы и вести переписку;\n" +
    "• решать проблемы в реальном времени.\n\n" +
    "Если передумал отправлять - /cancel.\n" +
    "Если готов - просто напиши сообщение.",

  thanks:
    "✅ Принято! Сообщение передано разработчику.\n\n" +
    "Если понадобится уточнение - с тобой свяжутся здесь, в этом чате.\n" +
    "Пока ждёшь, можно не писать повторно: я сохранил твоё обращение.",

  thanksPhoto:
    "✅ Принято! Скриншот и подпись переданы разработчику.\n" +
    "Если понадобится уточнение - напишут сюда.",

  cancel:
    "Ок, отменил. Если захочешь отправить жалобу - просто напиши её одним сообщением.",

  tooShort:
    "Слишком коротко - похоже на «привет» или случайное сообщение.\n" +
    "Опиши проблему чуть подробнее: что случилось, когда и как тебя найти в игре.\n" +
    "Если хочешь просто поздороваться - лучше нажми /start.",

  nonTextHint:
    "Я понимаю только текст и фото/скриншоты с подписью.\n" +
    "Опиши проблему текстом - так разработчику будет проще разобраться.",
};

// ---------- Точка входа webhook ----------

exports.handler = async (event) => {
  if (event.httpMethod === "GET") {
    return { statusCode: 200, body: "OK - complaint bot is running" };
  }

  if (event.httpMethod !== "POST") {
    return json({ ok: true });
  }

  const secret = event.headers["x-telegram-bot-api-secret-token"];
  if (process.env.WEBHOOK_SECRET && secret !== process.env.WEBHOOK_SECRET) {
    return { statusCode: 403, body: "Forbidden" };
  }

  if (!process.env.BOT_TOKEN) {
    console.error("Не задан BOT_TOKEN");
    return { statusCode: 500, body: "BOT_TOKEN is not set" };
  }

  try {
    const update = JSON.parse(event.body || "{}");
    if (!update || typeof update !== "object") {
      return { statusCode: 200, body: "" };
    }
    await handleUpdate(process.env.BOT_TOKEN, update);
    return { statusCode: 200, body: "" };
  } catch (e) {
    console.error("Ошибка обработки обновления:", e);
    return { statusCode: 200, body: "" };
  }
};
