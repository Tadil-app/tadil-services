import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { DbClient } from '@tadil-database';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { searchAuditLogs } from './audit-logs.query';
import { AuditLogPageDto } from './dtos/auditLog.dto';

@Controller('audit-logs')
@ApiTags('AuditLogs')
export class AuditLogsController {
  constructor(private readonly _db: DbClient) {}

  @Get()
  @RequirePermissions('audit_logs.read')
  @ApiOperation({ summary: 'Search the data audit log, newest first (last 30 days by default)' })
  @ApiOkResponse({ type: AuditLogPageDto })
  @ApiQuery({ name: 'search', required: false, description: 'Record id, start of its name, or author' })
  @ApiQuery({ name: 'action', required: false, enum: ['INSERT', 'UPDATE', 'DELETE'] })
  @ApiQuery({ name: 'table', required: false })
  @ApiQuery({ name: 'entityId', required: false })
  @ApiQuery({ name: 'actorId', required: false })
  @ApiQuery({ name: 'requestId', required: false })
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  search(
    @Query('search') search?: string,
    @Query('action') action?: string,
    @Query('table') table?: string,
    @Query('entityId') entityId?: string,
    @Query('actorId') actorId?: string,
    @Query('requestId') requestId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('cursor') cursor?: string,
    @Query('pageSize') pageSize?: string
  ): Promise<AuditLogPageDto> {
    return searchAuditLogs(this._db, {
      search,
      action,
      table,
      entityId,
      actorId,
      requestId,
      dateFrom,
      dateTo,
      cursor,
      pageSize,
    });
  }
}
