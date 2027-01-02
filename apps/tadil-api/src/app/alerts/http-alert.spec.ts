import {
  alertRecipient,
  sanitizeAlertMethod,
  sanitizeAlertPath,
  shouldAlertHttpStatus,
} from './http-alert';
import { HttpAlertService } from './http-alert.service';

describe('HTTP alert helpers', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it('alerts on upload rejections and server errors only', () => {
    expect(shouldAlertHttpStatus(413)).toBe(true);
    expect(shouldAlertHttpStatus(500)).toBe(true);
    expect(shouldAlertHttpStatus(403)).toBe(false);
    expect(shouldAlertHttpStatus(404)).toBe(false);
  });

  it('keeps admin API paths and drops the alert endpoint', () => {
    expect(
      sanitizeAlertPath(
        '/api/models/147994f1-b9ac-47bc-a8e9-7d2371e22203/images/add?x=1'
      )
    ).toBe('/api/models/147994f1-b9ac-47bc-a8e9-7d2371e22203/images/add');
    expect(sanitizeAlertPath('/api/ops/http-errors')).toBeNull();
    expect(sanitizeAlertPath('https://evil.example/api/models')).toBeNull();
    expect(sanitizeAlertMethod('post')).toBe('POST');
    expect(sanitizeAlertMethod('TRACE')).toBeNull();
  });

  it('sends alerts to ALERT_EMAIL, then the staff mailbox', () => {
    process.env.ALERT_EMAIL = 'ops@example.com, second@example.com';
    expect(alertRecipient()).toBe('ops@example.com, second@example.com');
    delete process.env.ALERT_EMAIL;
    process.env.STAFF_MAIL_FROM = 'Tadil Admin <tadil.refit@gmail.com>';
    expect(alertRecipient()).toBe('tadil.refit@gmail.com');
  });
});

describe('HttpAlertService', () => {
  const mail = { sendOpsAlert: jest.fn() };
  let service: HttpAlertService;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.REDIS_URL;
    process.env.ALERT_EMAIL = 'ops@example.com';
    process.env.ALERT_COOLDOWN_SECONDS = '900';
    mail.sendOpsAlert.mockResolvedValue(true);
    service = new HttpAlertService(mail as never);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('emails the first 413 and suppresses a retry of the same upload', async () => {
    const event = {
      status: 413,
      method: 'POST',
      path: '/api/models/147994f1-b9ac-47bc-a8e9-7d2371e22203/images/add',
      source: 'dashboard' as const,
      actorEmail: 'admin@example.com',
      host: 'tadill.com',
    };
    await expect(service.notify(event)).resolves.toBe(true);
    await expect(service.notify(event)).resolves.toBe(false);
    expect(mail.sendOpsAlert).toHaveBeenCalledTimes(1);
    expect(mail.sendOpsAlert.mock.calls[0][1]).toContain('HTTP 413');
  });

  it('does not email ordinary validation failures', async () => {
    await expect(
      service.notify({
        status: 400,
        method: 'POST',
        path: '/api/models/create',
        source: 'api',
      })
    ).resolves.toBe(false);
    expect(mail.sendOpsAlert).not.toHaveBeenCalled();
  });
});
