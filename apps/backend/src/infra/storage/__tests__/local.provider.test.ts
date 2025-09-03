import { describe, it, expect, beforeEach, afterEach } from "bun:test"
import { mkdirSync, rmSync, existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { Readable } from "node:stream"
import { LocalStorageProvider } from "../local.provider"

describe("LocalStorageProvider", () => {
  const testDir = "/tmp/dms-test-storage"
  let provider: LocalStorageProvider

  beforeEach(() => {
    // Clean up test directory
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true })
    }
    mkdirSync(testDir, { recursive: true })
    provider = new LocalStorageProvider(testDir)
  })

  afterEach(() => {
    // Clean up test directory
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true })
    }
  })

  describe("put", () => {
    it("should store a file from Node.js ReadableStream", async () => {
      const testContent = "Hello, World!"
      const key = "test/file.txt"
      const stream = Readable.from(testContent)

      const result = await provider.put({
        key,
        contentType: "text/plain",
        sizeBytes: testContent.length,
        stream,
      })

      expect(result).toEqual({
        key,
        size: testContent.length,
        mimeType: "text/plain",
      })

      // Verify file was created
      const filePath = join(testDir, key)
      expect(existsSync(filePath)).toBe(true)
      expect(readFileSync(filePath, "utf-8")).toBe(testContent)
    })

    it("should store a file from Web ReadableStream", async () => {
      const testContent = "Web Stream Content"
      const key = "web/test.txt"
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(testContent))
          controller.close()
        },
      })

      const result = await provider.put({
        key,
        contentType: "text/plain",
        sizeBytes: testContent.length,
        stream,
      })

      expect(result).toEqual({
        key,
        size: testContent.length,
        mimeType: "text/plain",
      })

      // Verify file was created
      const filePath = join(testDir, key)
      expect(existsSync(filePath)).toBe(true)
      expect(readFileSync(filePath, "utf-8")).toBe(testContent)
    })

    it("should create nested directories", async () => {
      const testContent = "Nested content"
      const key = "deeply/nested/path/file.txt"
      const stream = Readable.from(testContent)

      await provider.put({
        key,
        contentType: "text/plain",
        sizeBytes: testContent.length,
        stream,
      })

      const filePath = join(testDir, key)
      expect(existsSync(filePath)).toBe(true)
      expect(readFileSync(filePath, "utf-8")).toBe(testContent)
    })

    it("should handle binary content", async () => {
      const testContent = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) // PNG header
      const key = "image.png"
      const stream = Readable.from(testContent)

      const result = await provider.put({
        key,
        contentType: "image/png",
        sizeBytes: testContent.length,
        stream,
      })

      expect(result).toEqual({
        key,
        size: testContent.length,
        mimeType: "image/png",
      })

      const filePath = join(testDir, key)
      expect(existsSync(filePath)).toBe(true)
      const storedContent = readFileSync(filePath)
      expect(storedContent).toEqual(testContent)
    })
  })

  describe("get", () => {
    it("should retrieve a stored file", async () => {
      const testContent = "Retrieved content"
      const key = "retrieve/test.txt"
      const stream = Readable.from(testContent)

      // Store the file first
      await provider.put({
        key,
        contentType: "text/plain",
        sizeBytes: testContent.length,
        stream,
      })

      // Retrieve it
      const retrievedStream = await provider.get({ key })
      expect(retrievedStream).toBeDefined()

      // Convert stream to string for verification
      const chunks: Buffer[] = []
      const nodeStream = retrievedStream as NodeJS.ReadableStream
      for await (const chunk of nodeStream) {
        chunks.push(chunk)
      }
      const retrievedContent = Buffer.concat(chunks).toString("utf-8")
      expect(retrievedContent).toBe(testContent)
    })

    it("should return a stream for non-existent file (will fail on read)", async () => {
      const key = "non-existent/file.txt"
      
      // The provider returns a stream, but reading from it will fail
      const stream = await provider.get({ key })
      expect(stream).toBeDefined()
      
      // Reading from the stream should fail
      const nodeStream = stream as NodeJS.ReadableStream
      await expect(async () => {
        for await (const chunk of nodeStream) {
          // This should not be reached
        }
      }).toThrow()
    })
  })

  describe("getSignedUrl", () => {
    it("should generate a pseudo URL for local storage", async () => {
      const key = "test/file.txt"
      const expiresInSeconds = 600

      const url = await provider.getSignedUrl({ key, expiresInSeconds })

      expect(url).toBe(`/local/${encodeURIComponent(key)}?ttl=${expiresInSeconds}`)
    })

    it("should properly encode special characters in key", async () => {
      const key = "test/file with spaces & symbols!.txt"
      const expiresInSeconds = 300

      const url = await provider.getSignedUrl({ key, expiresInSeconds })

      expect(url).toBe(`/local/${encodeURIComponent(key)}?ttl=${expiresInSeconds}`)
    })
  })

  describe("delete", () => {
    it("should be a no-op (not implemented)", async () => {
      const key = "test/delete.txt"
      
      // Should not throw
      await expect(provider.delete({ key })).resolves.toBeUndefined()
    })
  })
})