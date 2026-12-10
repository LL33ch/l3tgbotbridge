import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Context } from 'telegraf';
import { appendFileSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { BotConfig } from '../config/bot.config';

/**
 * Logs every incoming update (who wrote, from which chat, what) and every
 * outgoing reply. Writes to the Nest logger and, if LOG_FILE is set, appends
 * one line per event to that file in ISO-8601 + message format.
 */
@Injectable()
export class MessageLoggerService {
  private readonly logger = new Logger('Telegram');
  private readonly cfg: BotConfig;
  private readonly filePath?: string;

  constructor(config: ConfigService) {
    this.cfg = config.getOrThrow<BotConfig>('bot');

    if (this.cfg.logMessages && this.cfg.logFile) {
      this.filePath = resolve(this.cfg.logFile);
      mkdirSync(dirname(this.filePath), { recursive: true });
    }
  }

  logIncoming(ctx: Context): void {
    if (!this.cfg.logMessages) return;
    this.write(this.describeIncoming(ctx));
  }

  logOutgoing(ctx: Context, text: string): void {
    if (!this.cfg.logMessages) return;
    const chatId = ctx.chat?.id ?? 'unknown';
    this.write(`OUT ${ctx.updateType} | chat ${chatId} | text: ${this.quote(text)}`);
  }

  private describeIncoming(ctx: Context): string {
    const parts = [
      `IN  ${ctx.updateType}`,
      this.chatPart(ctx),
      this.fromPart(ctx),
      this.contentPart(ctx),
      this.replyPart(ctx),
      this.forwardPart(ctx),
    ].filter((part): part is string => Boolean(part));

    return parts.join(' | ');
  }

  private chatPart(ctx: Context): string | undefined {
    const chat = ctx.chat;
    if (!chat) return undefined;

    const parts = [`chat ${chat.id}`, chat.type];
    if ('title' in chat && chat.title) parts.push(this.quote(chat.title));
    if ('username' in chat && chat.username) parts.push(`@${chat.username}`);
    return parts.join(' ');
  }

  private fromPart(ctx: Context): string | undefined {
    const from = ctx.from;
    if (!from) return undefined;

    const name = [from.first_name, from.last_name].filter(Boolean).join(' ');
    const parts = [`from ${from.id}`];
    if (name) parts.push(this.quote(name));
    if (from.username) parts.push(`@${from.username}`);
    if (from.is_bot) parts.push('(bot)');
    return parts.join(' ');
  }

  private contentPart(ctx: Context): string | undefined {
    const msg = ctx.message ?? ctx.editedMessage;
    if (msg) {
      const text = 'text' in msg ? msg.text : 'caption' in msg ? msg.caption : undefined;
      if (text) return `text: ${this.quote(text)}`;

      const media = this.detectMedia(msg);
      if (media) return media;
      return 'no text';
    }

    if (ctx.callbackQuery && 'data' in ctx.callbackQuery) {
      return `data: ${this.quote(ctx.callbackQuery.data ?? '')}`;
    }
    if (ctx.inlineQuery) return `query: ${this.quote(ctx.inlineQuery.query)}`;
    if (ctx.chosenInlineResult) return `query: ${this.quote(ctx.chosenInlineResult.query)}`;
    return undefined;
  }

  private replyPart(ctx: Context): string | undefined {
    const msg = ctx.message ?? ctx.editedMessage;
    const replied = msg && 'reply_to_message' in msg ? msg.reply_to_message : undefined;
    return replied ? `reply_to ${replied.message_id}` : undefined;
  }

  private forwardPart(ctx: Context): string | undefined {
    const msg = ctx.message ?? ctx.editedMessage;
    if (!msg || !('forward_origin' in msg) || !msg.forward_origin) return undefined;

    const origin = msg.forward_origin;
    switch (origin.type) {
      case 'user':
        return `forwarded from user ${origin.sender_user.id}`;
      case 'hidden_user':
        return `forwarded from ${this.quote(origin.sender_user_name)}`;
      case 'chat':
        return `forwarded from chat ${origin.sender_chat.id}`;
      case 'channel': {
        const title = 'title' in origin.chat && origin.chat.title ? ` ${this.quote(origin.chat.title)}` : '';
        return `forwarded from channel ${origin.chat.id}${title}`;
      }
      default:
        return 'forwarded';
    }
  }

  private detectMedia(msg: object): string | undefined {
    const mediaKeys = [
      'photo',
      'video',
      'video_note',
      'animation',
      'voice',
      'audio',
      'document',
      'sticker',
      'location',
      'contact',
      'poll',
      'dice',
      'venue',
      'invoice',
    ];

    return mediaKeys.find((key) => key in msg);
  }

  private quote(text: string): string {
    const singleLine = text.replace(/\r?\n/g, '\\n');
    const limit = this.cfg.logTextLimit;
    const clipped = limit > 0 && singleLine.length > limit ? `${singleLine.slice(0, limit)}…` : singleLine;
    return `"${clipped}"`;
  }

  private write(line: string): void {
    this.logger.log(line);
    if (!this.filePath) return;

    try {
      appendFileSync(this.filePath, `${new Date().toISOString()} ${line}\n`);
    } catch (error) {
      this.logger.error(`Failed to write ${this.filePath}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
