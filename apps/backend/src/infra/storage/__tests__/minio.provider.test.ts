import { describe, it, expect, beforeEach, mock } from "bun:test"
import { Readable } from "node:stream"
import { MinioStorageProvider } from "../minio.provider"

// Mock the AWS SDK
const mockS3Client = {
  send: mock(),
}

// Mock the getSignedUrl function
const mockGetSignedUrl = mock()

// Mock the AWS SDK modules
mock.module("@aws-sdk/client-s3", () => ({
  S3Client: mock(() => mockS3Client),
  PutObjectCommand: mock((params: any) => ({ ...params, command: "PutObject" })),
  GetObjectCommand: mock((params: any) => ({ ...params, command: "GetObject" })),
  DeleteObjectCommand: mock((params: any) => ({ ...params, command: "DeleteObject" })),
}))

mock.module("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: mockGetSignedUrl,
}))

describe("MinioStorageProvider", () => {
  let provider: MinioStorageProvider

  beforeEach(() => {
    // Reset all mocks
    mockS3Client.send.mockReset()
    mockGetSignedUrl.mockReset()

    // Create provider
    provider = new MinioStorageProvider()
  })

  describe("put", () => {
    it("should store a file from Node.js ReadableStream", async () => {
      const testContent = "Hello, MinIO!"
      const key = "test/file.txt"
      const stream = Readable.from(testContent)

      // Mock successful S3 response
      mockS3Client.send.mockResolvedValue({})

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

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.objectContaining({
          command: "PutObject",
          Bucket: "dms",
          Key: key,
          ContentType: "text/plain",
          ContentLength: testContent.length,
        })
      )
    })

    it("should store a file from Web ReadableStream", async () => {
      const testContent = "Web Stream to MinIO"
      const key = "web/test.txt"
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(testContent))
          controller.close()
        },
      })

      // Mock successful S3 response
      mockS3Client.send.mockResolvedValue({})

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

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.objectContaining({
          command: "PutObject",
          Bucket: "dms",
          Key: key,
          ContentType: "text/plain",
          ContentLength: testContent.length,
        })
      )
    })

    it("should handle binary content", async () => {
      const testContent = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) // PNG header
      const key = "image.png"
      const stream = Readable.from(testContent)

      // Mock successful S3 response
      mockS3Client.send.mockResolvedValue({})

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

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.objectContaining({
          command: "PutObject",
          Bucket: "dms",
          Key: key,
          ContentType: "image/png",
          ContentLength: testContent.length,
        })
      )
    })

    it("should handle nested paths", async () => {
      const testContent = "Nested MinIO content"
      const key = "deeply/nested/path/file.txt"
      const stream = Readable.from(testContent)

      // Mock successful S3 response
      mockS3Client.send.mockResolvedValue({})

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

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.objectContaining({
          command: "PutObject",
          Bucket: "dms",
          Key: key,
          ContentType: "text/plain",
          ContentLength: testContent.length,
        })
      )
    })
  })

  describe("get", () => {
    it("should retrieve a stored file", async () => {
      const testContent = "Retrieved MinIO content"
      const key = "retrieve/test.txt"
      const mockStream = Readable.from(testContent)

      // Mock S3 response with stream
      mockS3Client.send.mockResolvedValue({
        Body: mockStream,
      })

      const retrievedStream = await provider.get({ key })
      expect(retrievedStream).toBeDefined()
      expect(retrievedStream).toBe(mockStream)

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.objectContaining({
          command: "GetObject",
          Bucket: "dms",
          Key: key,
        })
      )
    })

    it("should throw error for non-existent file", async () => {
      const key = "non-existent/file.txt"
      
      // Mock S3 error response
      const error = new Error("NoSuchKey")
      mockS3Client.send.mockRejectedValue(error)
      
      await expect(provider.get({ key })).rejects.toThrow("NoSuchKey")
    })
  })

  describe("delete", () => {
    it("should delete a stored file", async () => {
      const key = "delete/test.txt"

      // Mock successful S3 response
      mockS3Client.send.mockResolvedValue({})

      await provider.delete({ key })

      expect(mockS3Client.send).toHaveBeenCalledWith(
        expect.objectContaining({
          command: "DeleteObject",
          Bucket: "dms",
          Key: key,
        })
      )
    })
  })

  describe("getSignedUrl", () => {
    it("should generate a signed URL", async () => {
      const key = "signed/test.txt"
      const expiresInSeconds = 600
      const mockUrl = "https://minio.example.com/bucket/key?signature=abc123"

      // Mock the getSignedUrl function
      mockGetSignedUrl.mockResolvedValue(mockUrl)

      const url = await provider.getSignedUrl({ key, expiresInSeconds })

      expect(url).toBe(mockUrl)
      expect(mockGetSignedUrl).toHaveBeenCalledWith(
        expect.any(Object), // S3Client
        expect.objectContaining({
          command: "GetObject",
          Bucket: "dms",
          Key: key,
        }),
        { expiresIn: expiresInSeconds }
      )
    })

    it("should generate different URLs for different expiration times", async () => {
      const key = "expiration/test.txt"
      const mockUrl1 = "https://minio.example.com/bucket/key?signature=abc123"
      const mockUrl2 = "https://minio.example.com/bucket/key?signature=def456"

      // Mock different URLs for different calls
      mockGetSignedUrl
        .mockResolvedValueOnce(mockUrl1)
        .mockResolvedValueOnce(mockUrl2)

      const url1 = await provider.getSignedUrl({ key, expiresInSeconds: 300 })
      const url2 = await provider.getSignedUrl({ key, expiresInSeconds: 600 })

      expect(url1).toBe(mockUrl1)
      expect(url2).toBe(mockUrl2)
      expect(url1).not.toBe(url2)
    })
  })

  describe("error handling", () => {
    it("should handle S3 errors gracefully", async () => {
      const key = "error/test.txt"
      const error = new Error("S3 Service Error")
      
      mockS3Client.send.mockRejectedValue(error)
      
      await expect(provider.put({
        key,
        contentType: "text/plain",
        sizeBytes: 10,
        stream: Readable.from("test"),
      })).rejects.toThrow("S3 Service Error")
    })
  })
})