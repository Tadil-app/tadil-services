import {
  isSessionValid,
  sessionCutoff,
  tokenIssuedAtMs,
} from './session-validity';

describe('session revocation', () => {
  it('keeps tokens valid until logout', () => {
    expect(isSessionValid(1_000, null)).toBe(true);
  });

  it('revokes a token issued before logout in the same second', () => {
    const issuedAt = Date.parse('2026-12-27T15:07:41.190Z');
    const logoutAt = sessionCutoff(Date.parse('2026-12-27T15:07:41.918Z'));
    expect(isSessionValid(issuedAt, logoutAt)).toBe(false);
  });

  it('accepts a new login issued after logout in the same second', () => {
    const logoutAt = sessionCutoff(Date.parse('2026-12-27T15:07:41.918Z'));
    const issuedAt = Date.parse('2026-12-27T15:07:41.941Z');
    expect(isSessionValid(issuedAt, logoutAt)).toBe(true);
  });

  it('reads authTimeMs when present and falls back to iat seconds', () => {
    expect(tokenIssuedAtMs({ authTimeMs: 1_700_000_000_123, iat: 1_700_000_000 })).toBe(
      1_700_000_000_123
    );
    expect(tokenIssuedAtMs({ iat: 1_700_000_000 })).toBe(1_700_000_000_000);
  });
});
