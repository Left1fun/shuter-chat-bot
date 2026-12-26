# Бот жалоб для игры — на Netlify

Telegram-бот, который принимает сообщения (жалобы) от игроков и пересылает
их вам: копия текста + имя, @username и ID автора. Игрок получает
подтверждение. Работает на Netlify Functions в режиме webhook — бесплатно.

## Что умеет

- Игрок пишет `/start` → получает приветствие
- Игрок пишет любое сообщение → вы получаете его копию с данными автора,
  игрок — подтверждение
- GET-запрос к функции отвечает `200 OK` — удобно для пинг-сервисов

## Структура проекта

```
game-complaints-bot/
├── netlify/
│   └── functions/
│       └── webhook.js      # вся логика бота
├── public/
│   └── index.html          # техническая страница сайта (не обязательна)
├── scripts/
│   └── set-webhook.js      # установка webhook одной командой
├── netlify.toml            # конфигурация Netlify
├── package.json
└── .gitignore
```

## Пошаговое развёртывание

### Шаг 1. Создайте бота у @BotFather
1. В Telegram откройте [@BotFather](https://t.me/BotFather) → `/newbot`
2. Задайте имя и username (должен заканчиваться на `bot`)
3. Скопируйте **токен** — он понадобится на шаге 3

### Шаг 2. Загрузите проект на GitHub
1. Создайте репозиторий (можно приватный)
2. Скопируйте содержимое этой папки в него и запушьте:
   ```bash
   git init
   git add .
   git commit -m "Complaint bot"
   git branch -M main
   git remote add origin https://github.com/ВАШ_ЛОГИН/ВАШ_РЕПО.git
   git push -u origin main
   ```

### Шаг 3. Подключите репозиторий к Netlify
1. Зарегистрируйтесь на [netlify.com](https://netlify.com) (можно через GitHub)
2. **Add new site → Import an existing project → GitHub** → выберите репозиторий
3. Настройки сборки подтянутся из `netlify.toml` автоматически — ничего менять не нужно
4. Нажмите **Deploy**. Через минуту сайт получит адрес вида
   `https://что-то.netlify.app` — запишите его

### Шаг 4. Узнайте свой chat_id
Бот должен знать, куда слать жалобы:
1. Напишите что-нибудь своему боту (например `/start`) — пока он не ответит, это нормально
2. Откройте в браузере:
   `https://api.telegram.org/bot<ТОКЕН>/getUpdates`
3. Найдите `"chat":{"id":123456789,...}` — это число и есть ваш `OWNER_CHAT_ID`

> Альтернатива: напишите боту [@userinfobot](https://t.me/userinfobot),
> он пришлёт ваш ID.

### Шаг 5. Задайте переменные окружения в Netlify
**Site configuration → Environment variables → Add a variable**, затем
**Deploys → Trigger deploy → Clear cache and deploy site**:

| Переменная | Значение |
| --- | --- |
| `BOT_TOKEN` | токен от @BotFather |
| `OWNER_CHAT_ID` | ваш числовой ID из шага 4 |
| `WEBHOOK_SECRET` | (рекомендуется) случайная строка, напр. `openssl rand -hex 32` |

### Шаг 6. Установите webhook
Локально из папки проекта:
```bash
BOT_TOKEN=<токен> SITE_URL=https://ВАШ-САЙТ.netlify.app WEBHOOK_SECRET=<секрет> \
  npm run set-webhook
```
Или одной командой curl:
```bash
curl "https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://ВАШ-САЙТ.netlify.app/.netlify/functions/webhook&secret_token=<СЕКРЕТ>"
```
Проверка: `https://api.telegram.org/bot<ТОКЕН>/getWebhookInfo` — поле `url`
должно совпадать, `pending_update_count` не должно расти.

### Шаг 7. Проверьте бота
Напишите боту `/start`, затем жалобу. Жалоба должна прийти вам,
игроку — подтверждение. Готово!

## Важно знать про бесплатный Netlify

- **Засыпание**: функция уничто­жается после ~30 минут без запросов, следующий
  вызов идёт с холодным стартом (задержка до нескольких секунд). Если это
  мешает — настройте бесплатный [UptimeRobot](https://uptimerobot.com):
  HTTP-пинг на `https://ВАШ-САЙТ.netlify.app/.netlify/functions/webhook`
  каждые 25 минут (функция отвечает на GET кодом 200).
- **Лимиты**: 125k вызовов функций в месяц на бесплатном тарифе — для бота
  жалоб этого более чем достаточно.
- **Только webhook**: не запускайте бота параллельно с long polling
  (например, локально) — Telegram вернёт ошибку 409.
- **Хранение данных**: у функций нет диска; если позже понадобится история
  жалоб — подключите внешнюю БД (Supabase, MongoDB Atlas).

## Как изменить тексты бота

Все фразы собраны в константе `TEXTS` внизу файла
`netlify/functions/webhook.js` — поменяйте строки и запушьте, Netlify
переразвернёт сайт автоматически.

## Если что-то не работает

| Симптом | Что проверить |
| --- | --- |
| Бот молчит | `getWebhookInfo`: правильный ли `url`, растёт ли `pending_update_count` |
| Ошибка в логах | Netlify → **Functions** → `webhook` → логи вызовов |
| Жалобы не приходят вам | Задан ли `OWNER_CHAT_ID`; писали ли вы боту **после** его развёртывания (иначе вашего чата в getUpdates может не быть) |
| 409 Conflict | Где-то параллельно запущен polling — остановите его и переустановите webhook |
