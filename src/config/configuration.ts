import { registerAs } from '@nestjs/config';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { BotConfig } from './bot.config';

const PARSE_MODES = ['HTML', 'Markdown', 'MarkdownV2'] as const;

function str(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function bool(value: string | undefined, fallback: boolean): boolean {
  const normalized = str(value)?.toLowerCase();
  if (normalized === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(normalized);
}

function nonNegativeInt(value: string | undefined, fallback: number): number {
  const normalized = str(value);
  if (normalized === undefined) return fallback;
  const parsed = Number(normalized);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Expected a non-negative integer, got "${value}"`);
  }
  return parsed;
}

function chatIds(value: string | undefined): number[] {
  return (value ?? '')
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const id = Number(item);
      if (!Number.isInteger(id)) {
        throw new Error(`ALLOWED_CHAT_IDS: "${item}" is not a valid chat id`);
      }
      return id;
    });
}

function textFromFile(path: string | undefined): string | undefined {
  if (!path) return undefined;
  const absolute = resolve(path);
  return readFileSync(absolute, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimEnd();
}

/** Fail fast on a broken .env instead of starting a misconfigured bot. */
export function validateEnv(raw: Record<string, unknown>): Record<string, unknown> {
  const env = raw as Record<string, string | undefined>;

  const token = str(env.BOT_TOKEN);
  if (!token) throw new Error('BOT_TOKEN is required');
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('BOT_TOKEN does not look like a Telegram bot token');
  }

  if (!str(env.REPLY_TEXT) && !str(env.REPLY_TEXT_FILE)) {
    throw new Error('REPLY_TEXT or REPLY_TEXT_FILE is required');
  }

  const textFile = str(env.REPLY_TEXT_FILE);
  if (textFile && !str(env.REPLY_TEXT) && !existsSync(resolve(textFile))) {
    throw new Error(`REPLY_TEXT_FILE not found: ${resolve(textFile)}`);
  }

  const parseMode = str(env.PARSE_MODE)?.toUpperCase();
  if (parseMode && !PARSE_MODES.includes(parseMode as (typeof PARSE_MODES)[number])) {
    throw new Error(`PARSE_MODE must be one of: ${PARSE_MODES.join(', ')}`);
  }

  const buttonText = str(env.BUTTON_TEXT);
  const buttonUrl = str(env.BUTTON_URL);
  if (buttonUrl && !buttonText) {
    throw new Error('BUTTON_TEXT is required when BUTTON_URL is set');
  }
  if (buttonUrl) {
    try {
      new URL(buttonUrl);
    } catch {
      throw new Error(`BUTTON_URL is not a valid URL: ${buttonUrl}`);
    }
  }

  chatIds(env.ALLOWED_CHAT_IDS);
  nonNegativeInt(env.LOG_TEXT_LIMIT, 500);
  return raw;
}

export const botConfig = registerAs(
  'bot',
  (): BotConfig => {
    const replyText = str(process.env.REPLY_TEXT) ?? textFromFile(str(process.env.REPLY_TEXT_FILE));
    if (!replyText) {
      throw new Error('REPLY_TEXT or REPLY_TEXT_FILE is required');
    }

    return {
      token: str(process.env.BOT_TOKEN)!,
      startText: str(process.env.START_TEXT) ?? replyText,
      replyText,
      buttonText: str(process.env.BUTTON_TEXT),
      buttonUrl: str(process.env.BUTTON_URL),
      callbackText: str(process.env.CALLBACK_TEXT) ?? replyText,
      parseMode: str(process.env.PARSE_MODE)?.toUpperCase() as BotConfig['parseMode'],
      allowedChatIds: chatIds(process.env.ALLOWED_CHAT_IDS),
      dropPendingUpdates: bool(process.env.DROP_PENDING_UPDATES, true),
      logMessages: bool(process.env.LOG_MESSAGES, true),
      logFile: str(process.env.LOG_FILE),
      logTextLimit: nonNegativeInt(process.env.LOG_TEXT_LIMIT, 500),
    };
  },
);
