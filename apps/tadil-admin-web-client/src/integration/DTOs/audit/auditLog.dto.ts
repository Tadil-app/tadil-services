export interface AuditLogDto {
  id: string;
  at: string;
  action: "INSERT" | "UPDATE" | "DELETE";
  table: string;
  entityId: string | null;
  entityLabel: string | null;
  actorType: string | null;
  actorId: string | null;
  actorName: string | null;
  source: string | null;
  requestId: string | null;
  /** Changed columns only for an update. */
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface AuditLogPageDto {
  data: AuditLogDto[];
  nextCursor: string | null;
}
