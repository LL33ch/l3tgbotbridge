export interface BotConfig {
  /** Bot token from @BotFather */
  token: string;
  /** Text sent for /start */
  startText: string;
  /** Text sent for any other message */
  replyText: string;
  /** Inline button label. Empty -> no button */
  buttonText?: string;
  /** Inline button link. Empty -> button becomes a callback button */
  buttonUrl?: string;
  /** Text sent when the callback button is pressed (falls back to replyText) */
  callbackText: string;
  /** Telegram parse mode */
  parseMode?: 'HTML' | 'Markdown' | 'MarkdownV2';
  /** Chat ids allowed to use the bot. Empty -> everyone */
  allowedChatIds: number[];
  /** Drop updates that arrived while the bot was offline */
  dropPendingUpdates: boolean;
  /** Log incoming/outgoing messages */
  logMessages: boolean;
  /** Optional log file path (appended, one line per event) */
  logFile?: string;
  /** Max characters of message text in the log, 0 = no limit */
  logTextLimit: number;
}
