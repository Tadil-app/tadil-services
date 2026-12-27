import { Controller, Get, Res } from '@nestjs/common';
import { DbClient } from '@tadil-database';
import type { Response } from 'express';
import { Public } from './auth/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(private readonly db: DbClient) {}

  @Public()
  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await this.db.$queryRaw`SELECT 1`;
      return { status: 'ok' };
    } catch {
      res.status(503);
      return { status: 'error' };
    }
  }
}
