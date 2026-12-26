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

async function handleUpdate(token, update) {
  const msg = update.message || update.edited_message;
  if (!msg || !msg.text) return;

  const from = msg.from || {};
  const chatId = msg.chat.id;

  if (msg.text.startsWith("/start")) {
    await callTelegram(token, "sendMessage", {
      chat_id: chatId,
      text: TEXTS.start,
    });
    return;
  }

  const ownerChat = String(
    process.env.OWNER_CHAT_ID || DEFAULT_OWNER_CHAT_ID
  ).trim();

  const nameParts = [];
  if (from.first_name) nameParts.push(from.first_name);
  if (from.last_name) nameParts.push(from.last_name);
  let author = nameParts.join(" ") || "без имени";
  if (from.username) author += ` (@${from.username})`;
  author += ` — ID ${from.id}`;

  const safeText = msg.text.slice(0, 4000);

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

  console.log(`Жалоба переслана: ${preview(msg.text)} (от ${from.id})`);
}

const TEXTS = {
  start:
    "Привет! Это бот поддержки игры.\n" +
    "Напиши сюда свою жалобу или вопрос одним сообщением — " +
    "я передам его разработчику и вернусь с ответом.\n\n" +
    "Пиши сразу по делу: что случилось, когда и как тебя найти в игре.",

  thanks:
    "Спасибо! Твоё сообщение получено и передано разработчику. " +
    "Если понадобится уточнение — я напишу тебе здесь.",
};

exports.handler = async (event) => {
  if (event.httpMethod === "GET") {
    return { statusCode: 200, body: "OK — complaint bot is running" };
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
