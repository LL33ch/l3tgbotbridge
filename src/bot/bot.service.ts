import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Telegraf, Context, Markup } from 'telegraf';
import { message } from 'telegraf/filters';
import { BotConfig } from '../config/bot.config';
import { MessageLoggerService } from './message-logger.service';

const CALLBACK_DATA = 'bot:reply';

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotService.name);
  private bot?: Telegraf;

  constructor(
    private readonly config: ConfigService,
    private readonly messages: MessageLoggerService,
  ) {}

  private get cfg(): BotConfig {
    return this.config.getOrThrow<BotConfig>('bot');
  }

  onModuleInit(): void {
    this.bot = new Telegraf(this.cfg.token);
    this.registerMiddleware(this.bot);
    this.registerHandlers(this.bot);
    this.bot.catch((error, ctx) => {
      this.logger.error(`Update ${ctx.update.update_id} failed: ${this.describe(error)}`);
    });

    this.bot
      .launch({ dropPendingUpdates: this.cfg.dropPendingUpdates }, () => {
        const username = this.bot?.botInfo?.username;
        this.logger.log(`Bot ${username ? `@${username}` : ''} is running (long polling)`);
        if (this.cfg.logFile) this.logger.log(`Message log file: ${this.cfg.logFile}`);
        if (this.cfg.buttonUrl) {
          this.logger.log(`Button "${this.cfg.buttonText}" opens ${this.cfg.buttonUrl}`);
        }
      })
      .catch((error) => {
        this.logger.error(`Bot launch failed: ${this.describe(error)}`);
        process.exit(1);
      });
  }

  onModuleDestroy(): void {
    this.bot?.stop('SIGTERM');
  }

  private registerMiddleware(bot: Telegraf): void {
    // Log every update first, so ignored chats and unexpected update types are visible too.
    bot.use(async (ctx, next) => {
      this.messages.logIncoming(ctx);
      await next();
    });

    bot.use(async (ctx, next) => {
      const chatId = ctx.chat?.id;
      const { allowedChatIds } = this.cfg;
      if (allowedChatIds.length > 0 && (chatId === undefined || !allowedChatIds.includes(chatId))) {
        this.logger.warn(`Ignored update from chat ${chatId ?? 'unknown'}: not in ALLOWED_CHAT_IDS`);
        return;
      }
      await next();
    });
  }

  private registerHandlers(bot: Telegraf): void {
    bot.start((ctx) => this.sendText(ctx, this.cfg.startText));

    bot.on(message('text'), (ctx) => this.sendText(ctx, this.cfg.replyText));

    bot.on('callback_query', async (ctx) => {
      if (!ctx.callbackQuery || !('data' in ctx.callbackQuery)) return;
      if (ctx.callbackQuery.data !== CALLBACK_DATA) return;

      await ctx.answerCbQuery().catch(() => undefined);
      await this.sendText(ctx, this.cfg.callbackText);
    });
  }

  private async sendText(ctx: Context, text: string): Promise<void> {
    const { parseMode } = this.cfg;
    try {
      await ctx.reply(text, {
        ...(parseMode ? { parse_mode: parseMode } : {}),
        reply_markup: this.buildKeyboard(),
      });
      this.messages.logOutgoing(ctx, text);
    } catch (error) {
      this.logger.error(`Failed to send reply: ${this.describe(error)}`);
    }
  }

  private buildKeyboard() {
    const { buttonText, buttonUrl } = this.cfg;
    if (!buttonText) return undefined;

    const button = buttonUrl
      ? Markup.button.url(buttonText, buttonUrl)
      : Markup.button.callback(buttonText, CALLBACK_DATA);

    return Markup.inlineKeyboard([[button]]).reply_markup;
  }

  private describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
