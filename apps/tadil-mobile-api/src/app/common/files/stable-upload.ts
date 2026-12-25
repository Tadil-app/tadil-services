import { createHash } from 'crypto';
import { promises as fs } from 'fs';
import { extname } from 'path';
import type { FileStorageService, ReadableFile } from '@tadil-common';

/**
 * Stores a file under an id derived from the owner and the bytes, so a retry
 * of the same upload returns the same object instead of creating another.
 */
export async function storeRetrySafeUpload(
  storage: FileStorageService,
  ownerId: string,
  file: ReadableFile
): Promise<string> {
  const extension = extname(file.path) || extname(file.originalName);
  const bytes = await fs.readFile(file.path);
  const digest = createHash('sha256').update(ownerId).update(bytes).digest('hex');
  const fileId = `${ownerId}-${digest}${extension}`;
  if (!(await storage.fileExists(fileId))) {
    await storage.uploadFile(fileId, file);
  }
  return fileId;
}
