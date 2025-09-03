export type StoredObjectMeta = {
  key: string
  size: number
  mimeType: string
}

export abstract class StorageProvider {
  abstract put(opts: {
    key: string
    contentType: string
    sizeBytes: number
    // Node/Bun ReadableStream
    stream: ReadableStream<Uint8Array> | NodeJS.ReadableStream
  }): Promise<StoredObjectMeta>

  abstract get(opts: { key: string }): Promise<ReadableStream<Uint8Array> | NodeJS.ReadableStream>

  abstract delete(opts: { key: string }): Promise<void>

  abstract getSignedUrl(opts: { key: string; expiresInSeconds: number }): Promise<string>
}

