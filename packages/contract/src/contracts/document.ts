
import { CreateDocumentDto, UpdateDocumentDto } from "@application/dtos/document.dto"
import { dtoStandardSchema } from "@application/utils/validation.utils"
import { appAuthenticatedBase } from "@contract/utils/oc.base"
import { DocumentSchema } from "@domain/document/document.entity"
import {
  GetDocumentsParamsSchema,
  GetDocumentsResultSchema,
  GetDocumentInputSchema,
  DeleteDocumentInputSchema,
  DownloadLinkInputSchema,
  DownloadLinkOutputSchema,
} from "@domain/document/document.schemas"
import { Schema as S } from "effect"
import { type } from "@orpc/contract"
import { z } from "zod/v4"

const base = appAuthenticatedBase

const DocumentPublic = DocumentSchema.pipe(S.omit("ownerId"))
const DocumentIdStruct = S.Struct({ id: DocumentSchema.id })

// List
export const listDocuments = base
  .route({
    method: "GET",
    path: "/documents",
    summary: "List documents with optional filters and pagination",
    tags: ["documents"],
  })
  .input(S.standardSchemaV1(GetDocumentsParamsSchema))
  .output(S.standardSchemaV1(GetDocumentsResultSchema))

// Get by id
export const getDocument = base
  .route({
    method: "GET",
    path: "/documents/:id",
    summary: "Get a document by id",
    tags: ["documents"],
    inputStructure: "detailed",
  })
  .input(S.standardSchemaV1(GetDocumentInputSchema))
  .output(S.standardSchemaV1(DocumentPublic))

// Create
export const createDocument = base
  .route({
    method: "POST",
    path: "/documents",
    summary: "Create a document (metadata only; upload handled separately)",
    tags: ["documents"],
  })
  .input(dtoStandardSchema(CreateDocumentDto))
  .output(S.standardSchemaV1(DocumentPublic))

// Update (partial)
export const updateDocument = base
  .route({
    method: "PATCH",
    path: "/documents/:id",
    summary: "Update document fields (name/tags/metadata)",
    tags: ["documents"],
    inputStructure: "detailed",
  })
  .input(dtoStandardSchema(UpdateDocumentDto))
  .output(S.standardSchemaV1(DocumentPublic))

// Delete
export const deleteDocument = base
  .route({
    method: "DELETE",
    path: "/documents/:id",
    summary: "Delete a document",
    tags: ["documents"],
    inputStructure: "detailed",
  })
  .input(S.standardSchemaV1(DeleteDocumentInputSchema))
  .output(S.standardSchemaV1(DocumentIdStruct))

// Upload (single file, multipart)
// Zod at the API boundary enables oRPC to switch to multipart/form-data automatically
const UploadInput = z.object({
  file: z.instanceof(File),
  name: z.string().min(1),
  // allow either repeated fields (?tags=a&tags=b) or a single comma string
  tags: z.union([z.array(z.string()), z.string()]).optional(),
  description: z.string().max(1000).optional(),
})

export const uploadDocument = base
  .route({
    method: "POST",
    path: "/documents/upload",
    summary: "Upload a single document (multipart/form-data)",
    tags: ["documents"],
  })
  .input(UploadInput)
  .output(S.standardSchemaV1(DocumentPublic))

// Create a short-lived download link for a document
export const createDownloadLink = base
  .route({
    method: "POST",
    path: "/documents/:id/download-link",
    summary: "Create a signed download link for a document",
    tags: ["documents"],
    inputStructure: "detailed",
  })
  .input(S.standardSchemaV1(DownloadLinkInputSchema))
  .output(S.standardSchemaV1(DownloadLinkOutputSchema))

export default {
  listDocuments,
  getDocument,
  createDocument,
  updateDocument,
  deleteDocument,
  uploadDocument,
  createDownloadLink,
}

