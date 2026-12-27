import {
  chatSendRule,
  rateLimitRules,
  requestPath,
  shouldSkipRateLimit,
} from './rate-limit.policy';

describe('rate limit policy', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it('skips health checks and CORS preflight', () => {
    expect(shouldSkipRateLimit('GET', '/api/health')).toBe(true);
    expect(shouldSkipRateLimit('OPTIONS', '/api/auth/login')).toBe(true);
    expect(shouldSkipRateLimit('POST', '/api/auth/login')).toBe(false);
  });

  it('normalizes the request path', () => {
    expect(requestPath('/api/auth/login/?x=1')).toBe('/api/auth/login');
  });

  it('limits login by IP and phone, then by the global IP budget', () => {
    const rules = rateLimitRules(
      'POST',
      '/api/auth/login',
      '203.0.113.10',
      '0501234567'
    );
    expect(rules.map((rule) => rule.name)).toEqual([
      'login-ip',
      'login-phone',
      'global-ip',
    ]);
    expect(rules[0]).toMatchObject({ id: '203.0.113.10', limit: 20 });
    expect(rules[1]?.id).toHaveLength(32);
    expect(rules[1]?.id).not.toContain('0501234567');
  });

  it('does not add a phone bucket when the login body has no usable phone', () => {
    const rules = rateLimitRules('POST', '/api/auth/login', '203.0.113.10', '');
    expect(rules.map((rule) => rule.name)).toEqual(['login-ip', 'global-ip']);
  });

  it('limits waitlist and uploads more tightly than ordinary reads', () => {
    expect(
      rateLimitRules('POST', '/api/locations/waitlist', '203.0.113.10').map(
        (rule) => rule.name
      )
    ).toEqual(['waitlist-ip', 'global-ip']);
    expect(
      rateLimitRules('POST', '/api/customer/files/upload', '203.0.113.10').map(
        (rule) => rule.name
      )
    ).toEqual(['upload-ip', 'global-ip']);
    expect(
      rateLimitRules('GET', '/api/customer/models', '203.0.113.10').map(
        (rule) => rule.name
      )
    ).toEqual(['global-ip']);
  });

  it('reads chat send limits from the environment when set', () => {
    process.env.RATE_LIMIT_CHAT_SEND = '4';
    expect(chatSendRule('user-1')).toMatchObject({
      name: 'chat-send',
      id: 'user-1',
      limit: 4,
    });
  });
});
