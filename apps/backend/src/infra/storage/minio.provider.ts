import { Readable } from "node:stream"
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl as awsGetSignedUrl } from "@aws-sdk/s3-request-presigner"
import { StorageProvider, type StoredObjectMeta } from "./storage.provider"
import storageConfig from "@/infra/config/storage.config"

function toS3Body(stream: ReadableStream<Uint8Array> | NodeJS.ReadableStream): NodeJS.ReadableStream | Uint8Array {
  if (stream && typeof (stream as NodeJS.ReadableStream).pipe === "function") {
    return stream as NodeJS.ReadableStream
  }
  if (Readable && typeof (Readable as any).fromWeb === "function") {
    return (Readable as any).fromWeb(stream as any)
  }
  throw new Error("Unsupported stream type")
}

export class MinioStorageProvider extends StorageProvider {
  private client: S3Client
  private bucket: string

  constructor() {
    super()
    this.client = new S3Client({
      forcePathStyle: true,
      region: "us-east-1",
      endpoint: `http${storageConfig.MINIO.USE_SSL ? "s" : ""}://${storageConfig.MINIO.ENDPOINT}:${storageConfig.MINIO.PORT}`,
      credentials: {
        accessKeyId: storageConfig.MINIO.ACCESS_KEY,
        secretAccessKey: storageConfig.MINIO.SECRET_KEY,
      },
    })
    this.bucket = storageConfig.MINIO.BUCKET
  }

  async put(opts: { key: string; contentType: string; sizeBytes: number; stream: ReadableStream<Uint8Array> | NodeJS.ReadableStream }): Promise<StoredObjectMeta> {
    const Body = toS3Body(opts.stream)
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: opts.key,
        ContentType: opts.contentType,
        Body,
        ContentLength: opts.sizeBytes,
      }),
    )
    return { key: opts.key, size: opts.sizeBytes, mimeType: opts.contentType }
  }

  async get(opts: { key: string }) {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: opts.key }))
    // res.Body is a Node stream
    return res.Body as unknown as NodeJS.ReadableStream
  }

  async delete(opts: { key: string }): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: opts.key }))
  }

  async getSignedUrl(opts: { key: string; expiresInSeconds: number }): Promise<string> {
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: opts.key })
    return await awsGetSignedUrl(this.client, cmd, { expiresIn: opts.expiresInSeconds })
  }
}

