import { ApiProperty } from '@nestjs/swagger';

export class AuditLogDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  at!: string;

  @ApiProperty({ enum: ['INSERT', 'UPDATE', 'DELETE'] })
  action!: string;

  @ApiProperty()
  table!: string;

  @ApiProperty({ type: String, nullable: true })
  entityId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  entityLabel!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actorType!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actorId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actorName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  source!: string | null;

  @ApiProperty({ type: String, nullable: true })
  requestId!: string | null;

  @ApiProperty({ type: Object, nullable: true, description: 'Changed columns only for an update' })
  before!: Record<string, unknown> | null;

  @ApiProperty({ type: Object, nullable: true, description: 'Changed columns only for an update' })
  after!: Record<string, unknown> | null;
}

export class AuditLogPageDto {
  @ApiProperty({ type: AuditLogDto, isArray: true })
  data!: AuditLogDto[];

  @ApiProperty({ type: String, nullable: true, description: 'Pass it back as `cursor` for the next page' })
  nextCursor!: string | null;
}
