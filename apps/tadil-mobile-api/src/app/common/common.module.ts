import { Module } from '@nestjs/common';
import {
  DbClientProvider,
  DataReaderProvider,
  FileStorageProvider,
} from './common.providers';
import { CacheService } from './cache/cache.service';
import { RateLimitService } from './rate-limit/rate-limit.service';

@Module({
  imports: [],
  providers: [
    DbClientProvider,
    DataReaderProvider,
    FileStorageProvider,
    CacheService,
    RateLimitService,
  ],
  exports: [
    DbClientProvider,
    DataReaderProvider,
    FileStorageProvider,
    CacheService,
    RateLimitService,
  ],
})
export class CommonModule {}
