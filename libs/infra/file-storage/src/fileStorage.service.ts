import * as Minio from 'minio';
import { Readable } from 'stream';
import {
  FileMetadata,
  FileStorageService,
  InfrastructureException,
  ReadableFile,
} from '@tadil-common';

export class MinioFileStorageService implements FileStorageService {
  private minioClient: Minio.Client;
  private bucketName: string;

  constructor(
    endpoint: string,
    port: number,
    accessKey: string,
    secretKey: string,
    bucketName: string,
    useSSL: boolean
  ) {
    this.minioClient = new Minio.Client({
      endPoint: endpoint,
      port: port,
      accessKey: accessKey,
      secretKey: secretKey,
      useSSL: useSSL,
    });
    this.bucketName = bucketName;
  }

  /**
   * Ensures the configured bucket exists, creating it if necessary.
   * Intended to be called once at application startup.
   */
  async ensureBucketExists(): Promise<void> {
    try {
      const exists = await this.minioClient.bucketExists(this.bucketName);
      if (!exists) {
        await this.minioClient.makeBucket(this.bucketName);
      }
    } catch (error: unknown) {
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error ensuring bucket "${this.bucketName}" exists: ${error.message}`
        );
      else
        throw new InfrastructureException(
          `Error ensuring bucket "${this.bucketName}" exists: ${error}`
        );
    }
  }

  async uploadFile(fileId: string, file: ReadableFile): Promise<string> {
    try {
      const metaData = {
        'Content-Type': file.mimetype,
        OriginalName: file.originalName,
      };
      await this.minioClient.fPutObject(
        this.bucketName,
        fileId,
        file.path,
        metaData
      );
      return file.originalName;
    } catch (error: unknown) {
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error uploading file: ${error.message}`
        );
      else throw new InfrastructureException(`Error uploading file: ${error}`);
    }
  }

  async getFileUrl(fileId: string, expirySeconds: number): Promise<string> {
    try {
      const url = await this.minioClient.presignedUrl(
        'GET',
        this.bucketName,
        fileId,
        expirySeconds
      );
      return url;
    } catch (error: unknown) {
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error getting file URL: ${error.message}`
        );
      else
        throw new InfrastructureException(`Error getting file URL: ${error}`);
    }
  }

  async statFile(fileId: string): Promise<FileMetadata> {
    try {
      const stat = await this.minioClient.statObject(this.bucketName, fileId);
      const contentType = Object.entries(stat.metaData).find(
        ([key]) => key.toLowerCase() === 'content-type'
      )?.[1];
      return { contentType: typeof contentType === 'string' ? contentType : undefined };
    } catch (error: unknown) {
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error getting file metadata: ${error.message}`
        );
      else
        throw new InfrastructureException(
          `Error getting file metadata: ${error}`
        );
    }
  }

  async fileExists(fileId: string): Promise<boolean> {
    try {
      await this.minioClient.statObject(this.bucketName, fileId);
      return true;
    } catch (error: unknown) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      const message = error instanceof Error ? error.message : String(error);
      if (
        code === 'NotFound' ||
        code === 'NoSuchKey' ||
        /not found|does not exist/i.test(message)
      ) {
        return false;
      }
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error checking file: ${error.message}`
        );
      throw new InfrastructureException(`Error checking file: ${error}`);
    }
  }

  async downloadFile(fileId: string): Promise<Readable> {
    try {
      const stream = await this.minioClient.getObject(this.bucketName, fileId);
      return stream;
    } catch (error: unknown) {
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error downloading file: ${error.message}`
        );
      else
        throw new InfrastructureException(`Error downloading file: ${error}`);
    }
  }

  public async deleteFile(fileId: string): Promise<void> {
    try {
      await this.minioClient.removeObject(this.bucketName, fileId);
    } catch (error: unknown) {
      if (error instanceof Error)
        throw new InfrastructureException(
          `Error deleting file: ${error.message}`
        );
      else throw new InfrastructureException(`Error deleting file: ${error}`);
    }
  }
}
