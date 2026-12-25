import { Module } from '@nestjs/common';
import {
  DbClientProvider,
  DataReaderProvider,
  FileStorageProvider,
} from './common.providers';
import { CacheService } from './cache/cache.service';

@Module({
  imports: [],
  providers: [DbClientProvider, DataReaderProvider, FileStorageProvider, CacheService],
  exports: [DbClientProvider, DataReaderProvider, FileStorageProvider, CacheService],
})
export class CommonModule {}
