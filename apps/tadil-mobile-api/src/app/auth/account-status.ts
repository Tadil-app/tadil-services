import { UnauthorizedException } from '@nestjs/common';
import { DbClient } from '@tadil-database';
import { isDeletedAccountPhone } from '@tadil-users';
import { WsException } from '@nestjs/websockets';
import type { JwtPayload } from 'jsonwebtoken';
import {
  isSessionValid,
  tokenIssuedAtMs,
} from './session-validity';

export { isSessionValid, sessionCutoff, tokenIssuedAtMs } from './session-validity';

export async function assertAccountActive(
  db: DbClient,
  payload: string | JwtPayload
): Promise<void> {
  const sub = typeof payload === 'string' ? undefined : payload.sub;
  if (typeof sub !== 'string' || !sub) {
    throw new UnauthorizedException();
  }
  const user = await db.user.findUnique({
    where: { id: sub },
    select: { phone: true, sessionsValidAfter: true },
  });
  if (!user || isDeletedAccountPhone(user.phone)) {
    throw new UnauthorizedException();
  }
  if (
    !isSessionValid(
      tokenIssuedAtMs(payload as JwtPayload),
      user.sessionsValidAfter
    )
  ) {
    throw new UnauthorizedException();
  }
}

export async function assertSocketAccountActive(
  db: DbClient,
  payload: string | JwtPayload
): Promise<void> {
  try {
    await assertAccountActive(db, payload);
  } catch {
    throw new WsException('Unauthorized');
  }
}
