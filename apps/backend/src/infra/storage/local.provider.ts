import { mkdirSync, createWriteStream, existsSync, createReadStream, promises as fsp } from "node:fs"
import { Readable } from "node:stream"
import { join, dirname } from "node:path"
import { StorageProvider, type StoredObjectMeta } from "./storage.provider"
import storageConfig from "@/infra/config/storage.config"

export class LocalStorageProvider extends StorageProvider {
  constructor(private readonly baseDir: string = storageConfig.STORAGE_DIR) {
    super()
    if (!existsSync(baseDir)) mkdirSync(baseDir, { recursive: true })
  }

  async put(opts: {
    key: string
    contentType: string
    sizeBytes: number
    stream: ReadableStream<Uint8Array> | NodeJS.ReadableStream
  }): Promise<StoredObjectMeta> {
    const dest = join(this.baseDir, opts.key)
    const dir = dirname(dest)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

    // Handle both Node and Web streams
    const maybeNode = opts.stream as any
    let size = 0
    if (maybeNode && typeof maybeNode.pipe === "function") {
      const writeStream = createWriteStream(dest)
      await new Promise<void>((resolve, reject) => {
        maybeNode.pipe(writeStream)
        writeStream.on("finish", () => resolve())
        writeStream.on("error", (err) => reject(err))
        maybeNode.on("error", (err: unknown) => reject(err as Error))
      })
      size = (writeStream as any).bytesWritten ?? 0
    } else if (Readable && typeof (Readable as any).fromWeb === "function") {
      const nodeStream = (Readable as any).fromWeb(opts.stream as any)
      const writeStream = createWriteStream(dest)
      await new Promise<void>((resolve, reject) => {
        nodeStream.pipe(writeStream)
        writeStream.on("finish", () => resolve())
        writeStream.on("error", (err) => reject(err))
        nodeStream.on("error", (err: unknown) => reject(err as Error))
      })
      size = (writeStream as any).bytesWritten ?? 0
    } else {
      // Fallback: read web stream into memory then write file
      const reader = (opts.stream as any).getReader?.()
      const chunks: Uint8Array[] = []
      if (reader && typeof reader.read === "function") {
        // Web ReadableStream
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          if (value) chunks.push(value)
        }
      }
      const buf = Buffer.concat(chunks.map((u) => Buffer.from(u)))
      await fsp.writeFile(dest, buf)
      size = buf.length
    }

    return { key: opts.key, size: size || opts.sizeBytes, mimeType: opts.contentType }
  }

  async get(opts: { key: string }) {
    const file = join(this.baseDir, opts.key)
    return createReadStream(file) as unknown as ReadableStream<Uint8Array>
  }

  async delete(opts: { key: string }): Promise<void> {
    // For now, no-op; implement unlink if needed later
    void opts
  }

  async getSignedUrl(opts: { key: string; expiresInSeconds: number }): Promise<string> {
    // For local, return a pseudo URL path; real signing will be for S3/minio
    return `/local/${encodeURIComponent(opts.key)}?ttl=${opts.expiresInSeconds}`
  }
}

