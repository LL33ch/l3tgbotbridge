# L3tg Bridge Bot

Минимальный Telegram-бот на NestJS: бот отвечает готовым текстом с кнопкой.
Всё поведение задаётся через переменные окружения, кода менять не нужно.

## Что умеет

- `/start` → текст из `START_TEXT` (или `REPLY_TEXT`, если `START_TEXT` не задан)
- любое текстовое сообщение → текст из `REPLY_TEXT`
- кнопка под сообщением:
  - `BUTTON_URL` задан → кнопка-ссылка
  - `BUTTON_URL` пуст → callback-кнопка, по нажатию бот отправляет `CALLBACK_TEXT`
  - `BUTTON_TEXT` пуст → сообщение без кнопки
- необязательный белый список чатов через `ALLOWED_CHAT_IDS`
- строгая валидация `.env` на старте (бот не запустится с битым конфигом)

Работает через long polling, HTTP-сервер не поднимается.

## Требования

- Node.js 20+
- токен бота от [@BotFather](https://t.me/BotFather)

## Запуск

```bash
npm install
copy .env.example .env   # Windows
# cp .env.example .env   # Linux / macOS
# отредактируйте .env: минимум BOT_TOKEN и REPLY_TEXT
npm run start:dev
```

Продакшн:

```bash
npm run build
npm run start:prod
```

## Переменные окружения

| Переменная             | Обязательна | По умолчанию    | Описание                                                        |
| ---------------------- | ----------- | --------------- | --------------------------------------------------------------- |
| `BOT_TOKEN`            | да          | —               | Токен бота от @BotFather                                        |
| `REPLY_TEXT`           | да          | —               | Текст ответа на любое сообщение                                 |
| `START_TEXT`           | нет         | `REPLY_TEXT`    | Текст ответа на `/start`                                        |
| `BUTTON_TEXT`          | нет         | —               | Надпись на кнопке; пусто — кнопки нет                           |
| `BUTTON_URL`           | нет         | —               | Ссылка кнопки; пусто — callback-кнопка                          |
| `CALLBACK_TEXT`        | нет         | `REPLY_TEXT`    | Текст, который приходит по нажатию callback-кнопки              |
| `PARSE_MODE`           | нет         | —               | `HTML`, `Markdown` или `MarkdownV2`                             |
| `ALLOWED_CHAT_IDS`     | нет         | —               | Chat id через запятую; пусто — бот доступен всем                |
| `DROP_PENDING_UPDATES` | нет         | `true`          | Отбрасывать сообщения, пришедшие пока бот был выключен          |

Файлы `.env` и `.env.local` подхватываются автоматически; `.env.local` приоритетнее.

## Структура

```
src/
  main.ts                  # bootstrap Nest-контекста (без HTTP)
  app.module.ts            # ConfigModule + BotModule
  config/
    bot.config.ts          # тип конфига
    configuration.ts       # чтение и валидация env
  bot/
    bot.module.ts
    bot.service.ts         # Telegraf: middleware, хендлеры, клавиатура
```

## Полезно знать

- Если у бота был установлен вебхук, long polling не заработает — снимите его:
  `https://api.telegram.org/bot<TOKEN>/deleteWebhook`
- `ALLOWED_CHAT_IDS` удобно заполнять после первого запуска: id чата пишется в лог
  предупреждением, когда сообщение приходит от неразрешённого чата.
- Бот корректно останавливается по `Ctrl+C` (`SIGINT`/`SIGTERM`).
# l3tgbotbridge
