import { Module } from '@nestjs/common';
import { BotService } from './bot.service';
import { MessageLoggerService } from './message-logger.service';

@Module({
  providers: [BotService, MessageLoggerService],
})
export class BotModule {}
