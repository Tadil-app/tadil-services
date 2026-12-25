import { createHash } from 'crypto';
import { mkdtemp, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { FileStorageService, ReadableFile } from '@tadil-common';
import { storeRetrySafeUpload } from './stable-upload';

async function tempFile(name: string, contents: string): Promise<ReadableFile> {
  const dir = await mkdtemp(join(tmpdir(), 'tadil-upload-'));
  const path = join(dir, name);
  await writeFile(path, contents);
  return {
    path,
    originalName: name,
    mimetype: 'image/png',
    size: Buffer.byteLength(contents),
  };
}

function expectedId(ownerId: string, contents: string, extension: string): string {
  const digest = createHash('sha256').update(ownerId).update(contents).digest('hex');
  return `${ownerId}-${digest}${extension}`;
}

describe('storeRetrySafeUpload', () => {
  let storage: jest.Mocked<FileStorageService>;

  beforeEach(() => {
    storage = {
      uploadFile: jest.fn().mockResolvedValue('stored'),
      getFileUrl: jest.fn(),
      statFile: jest.fn(),
      fileExists: jest.fn(),
      downloadFile: jest.fn(),
      deleteFile: jest.fn(),
    };
  });

  it('stores a new file under an id derived from the owner and the bytes', async () => {
    const file = await tempFile('photo.png', 'same-bytes');
    storage.fileExists.mockResolvedValue(false);

    const fileId = await storeRetrySafeUpload(storage, 'user-1', file);

    expect(fileId).toBe(expectedId('user-1', 'same-bytes', '.png'));
    expect(storage.uploadFile).toHaveBeenCalledWith(fileId, file);
  });

  it('reuses the stored object when the same upload is retried', async () => {
    const file = await tempFile('photo.png', 'same-bytes');
    storage.fileExists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    const first = await storeRetrySafeUpload(storage, 'user-1', file);
    const retry = await storeRetrySafeUpload(storage, 'user-1', file);

    expect(retry).toBe(first);
    expect(storage.uploadFile).toHaveBeenCalledTimes(1);
  });

  it('gives different owners different ids for the same bytes', async () => {
    const file = await tempFile('photo.png', 'same-bytes');
    storage.fileExists.mockResolvedValue(false);

    const first = await storeRetrySafeUpload(storage, 'user-1', file);
    const second = await storeRetrySafeUpload(storage, 'user-2', file);

    expect(first).not.toBe(second);
    expect(storage.uploadFile).toHaveBeenCalledTimes(2);
  });
});
