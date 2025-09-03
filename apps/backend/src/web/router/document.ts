import { DocumentWorkflows } from "@application/workflows"
import { CreateDocumentDto } from "@application/dtos/document.dto"
import { StorageProvider } from "@/infra/storage/storage.provider"
import storageConfig from "@/infra/config/storage.config"
import { container } from "tsyringe"
import { authenticated } from "@/web/utils/orpc"
import { handleAppResult } from "@/web/utils/result-handler"

const base = authenticated.document

const listHandler = base.listDocuments.handler(async ({ input, context }) => {
  const documentWorkflows = container.resolve(DocumentWorkflows)
  const result = await documentWorkflows.list(context.user, input)
  return handleAppResult(result)
})

const getHandler = base.getDocument.handler(async ({ input, context }) => {
  const documentWorkflows = container.resolve(DocumentWorkflows)
  const result = await documentWorkflows.get(context.user, input.params.id)
  return handleAppResult(result)
})

const createHandler = base.createDocument.handler(async ({ input, context }) => {
  const documentWorkflows = container.resolve(DocumentWorkflows)
  const result = await documentWorkflows.create(input, context.user)
  return handleAppResult(result)
})

const updateHandler = base.updateDocument.handler(async ({ input, context }) => {
  const documentWorkflows = container.resolve(DocumentWorkflows)
  const result = await documentWorkflows.update(input, context.user)
  return handleAppResult(result)
})

const deleteHandler = base.deleteDocument.handler(async ({ input, context }) => {
  const documentWorkflows = container.resolve(DocumentWorkflows)
  const result = await documentWorkflows.remove(context.user, input.params.id)
  return handleAppResult(result)
})

// Upload handler (oRPC-native File input)
const uploadHandler = base.uploadDocument.handler(async ({ input, context }) => {
  const file = input.file as File
  const name = input.name as string
  const description = (input as any).description as string | undefined

  const rawTags = (input as any).tags
  const tags = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === "string"
      ? rawTags.split(",").map((t) => t.trim()).filter(Boolean)
      : []

  if (!storageConfig.ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error("Unsupported mime type")
  }
  const maxBytes = storageConfig.MAX_UPLOAD_MB * 1024 * 1024
  if (file.size > maxBytes) throw new Error("File too large")
  if (tags.length > storageConfig.MAX_TAGS) throw new Error("Too many tags")
  if (description && description.length > storageConfig.MAX_DESC_LEN) {
    throw new Error("Description too long")
  }

  const storage = container.resolve("StorageProvider") as StorageProvider
  const key = `${context.user.id}/${crypto.randomUUID()}-${file.name}`
  const stored = await storage.put({
    key,
    contentType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    stream: file.stream(),
  })

  const documentWorkflows = container.resolve(DocumentWorkflows)
  const dtoResult = CreateDocumentDto.create({
    body: {
      name,
      storageKey: stored.key,
      size: stored.size,
      mimeType: stored.mimeType,
      tags,
      metadata: description ? { description: description } : {},
    },
  })

  if (dtoResult.isErr()) {
    throw new Error(`Invalid document data: ${dtoResult.unwrapErr().message}`)
  }

  const result = await documentWorkflows.create(dtoResult.unwrap(), context.user)

  return handleAppResult(result)
})

// Create download-link (returns a signed URL or local pseudo URL)
const createDownloadLinkHandler = base.createDownloadLink.handler(async ({ input, context }) => {
  const documentWorkflows = container.resolve(DocumentWorkflows)
  const res = await documentWorkflows.get(context.user, input.params.id)
  const docResult = handleAppResult(res) as unknown as { storageKey: string }

  const storage = container.resolve("StorageProvider") as StorageProvider
  const ttl = storageConfig.MINIO.SIGN_TTL_SECONDS
  const url = await storage.getSignedUrl({ key: docResult.storageKey, expiresInSeconds: ttl })

  return { url, expiresInSeconds: ttl }
})

export default base.router({
  listDocuments: listHandler,
  getDocument: getHandler,
  createDocument: createHandler,
  updateDocument: updateHandler,
  deleteDocument: deleteHandler,
  uploadDocument: uploadHandler,
  createDownloadLink: createDownloadLinkHandler,
})

