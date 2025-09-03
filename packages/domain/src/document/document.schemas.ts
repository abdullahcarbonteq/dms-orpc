import { Schema as S } from "effect"
import { DocumentSchema } from "./document.entity"
import { UserSchema } from "@domain/user/user.entity"
import { PaginatedResultSchema, PaginationParamsSchema } from "@domain/utils/pagination.utils"

// Encoded document without ownerId for public read models
const DocumentPublic = DocumentSchema.pipe(S.omit("ownerId"))
export type DocumentPublicEncoded = S.Schema.Encoded<typeof DocumentPublic>

export const NewDocumentWithOwnerSchema = DocumentSchema.pipe(
  S.pick("name", "storageKey", "size", "mimeType", "tags", "metadata"),
  S.extend(
    S.Struct({
      ownerId: UserSchema.id,
    }),
  ),
)
export type NewDocumentWithOwner = S.Schema.Type<typeof NewDocumentWithOwnerSchema>

export const DocumentFiltersSchema = S.Struct({
  ownerId: S.optional(UserSchema.id),
  search: S.optional(S.String),
  tags: S.optional(S.Array(S.String)),
  meta: S.optional(S.Record({ key: S.String, value: S.String })),
  sinceMs: S.optional(S.Number.pipe(S.int(), S.positive())),
})

export const GetDocumentsParamsSchema = S.Struct({
  filters: DocumentFiltersSchema,
  pagination: PaginationParamsSchema,
})
export type GetDocumentsParams = S.Schema.Encoded<typeof GetDocumentsParamsSchema>

export const GetDocumentsResultSchema = PaginatedResultSchema(
  S.encodedSchema(DocumentPublic),
)
export type GetDocumentsResult = S.Schema.Encoded<typeof GetDocumentsResultSchema>

// Additional schemas for contract endpoints
export const GetDocumentInputSchema = S.Struct({
  params: S.Struct({
    id: DocumentSchema.id,
  }),
})

export const DeleteDocumentInputSchema = S.Struct({
  params: S.Struct({
    id: DocumentSchema.id,
  }),
})

export const DownloadLinkInputSchema = S.Struct({
  params: S.Struct({
    id: DocumentSchema.id,
  }),
})

export const DownloadLinkOutputSchema = S.Struct({
  url: S.String,
  expiresInSeconds: S.Number,
})

