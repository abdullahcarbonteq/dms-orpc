import { BaseEntity, defineEntityStruct } from "@domain/utils/base.entity"
import { Opt } from "@domain/utils/refined-types"
import { createEncoderDecoderBridge } from "@domain/utils/schema-utils"
import { Schema as S } from "effect"
import { UserSchema } from "@domain/user/user.entity"
import type { Result } from "@carbonteq/fp"
import { Result as R, Option } from "@carbonteq/fp"
import {
  DocumentOwnershipError,
  DocumentPermissionError,
} from "./document.errors"
import type { UserType } from "@domain/user/user.entity"

// Core Document schema (Effect Schema)
// Fields: name, storageKey (path or key in provider), size (bytes), mimeType, ownerId, tags, metadata
export const DocumentSchema = defineEntityStruct("DocumentId", {
  name: S.String.pipe(S.minLength(1)),
  storageKey: S.String.pipe(
    S.minLength(1),
    S.annotations({ description: "Provider-specific key/path to locate the file" }),
  ),
  size: S.Number.pipe(
    S.int(),
    S.greaterThanOrEqualTo(0),
    S.annotations({ description: "File size in bytes" }),
  ),
  mimeType: S.String.pipe(
    S.minLength(3),
    S.annotations({ description: "MIME type of the document (e.g., application/pdf)" }),
  ),
  ownerId: UserSchema.id,
  tags: S.Array(S.String).pipe(
    S.annotations({ description: "Free-form tags for search and organization" }),
  ),
  metadata: S.Record({ key: S.String, value: S.String }).pipe(
    S.annotations({ description: "Arbitrary string key-value metadata" }),
  ),
  description: Opt(S.String),
})
export const DocumentId = DocumentSchema.id

export type DocumentType = S.Schema.Type<typeof DocumentSchema>
export type DocumentEncoded = S.Schema.Encoded<typeof DocumentSchema>

// Creation payload: everything except generated base fields and ownerId derived from user
export const NewDocumentSchema = DocumentSchema.pipe(
  S.pick("name", "storageKey", "size", "mimeType", "tags", "metadata"),
)
export type NewDocumentType = S.Schema.Type<typeof NewDocumentSchema>
export type NewDocumentEncoded = S.Schema.Encoded<typeof NewDocumentSchema>

const bridge = createEncoderDecoderBridge(DocumentSchema)

export class DocumentEntity extends BaseEntity implements DocumentType {
  override readonly id: DocumentType["id"]

  readonly name: string
  readonly storageKey: string
  readonly size: number
  readonly mimeType: string
  readonly ownerId: DocumentType["ownerId"]
  readonly tags: Array<string>
  readonly metadata: Record<string, string>
  readonly description: DocumentType["description"]

  private constructor(data: DocumentType) {
    super(data)
    this.id = data.id
    this.name = data.name
    this.storageKey = data.storageKey
    this.size = data.size
    this.mimeType = data.mimeType
    this.ownerId = data.ownerId
    this.tags = [...data.tags]
    this.metadata = data.metadata
    this.description = data.description
  }

  static create(data: NewDocumentType, ownerId: DocumentType["ownerId"]): DocumentEntity {
    const docData: DocumentType = {
      ...DocumentSchema.baseInit(),
      ...data,
      ownerId,
      description: Option.None,
    }

    return new DocumentEntity(docData)
  }

  static from(data: DocumentType): DocumentEntity {
    return new DocumentEntity(data)
  }

  static fromEncoded(data: DocumentEncoded) {
    return bridge.deserialize(data).map((d) => new DocumentEntity(d))
  }

  serialize() {
    return bridge.serialize(this)
  }

  // Returns a persistence payload without immutable/derived fields
  updateData() {
    return this.serialize().map((encoded) => {
      const { id, createdAt, ownerId, ...rest } = encoded
      return rest
    })
  }

  // --- Guards & permissions ---
  isOwner(userId: UserType["id"]): boolean {
    return this.ownerId === userId
  }

  ensureIsOwner(user: { id: UserType["id"] }): Result<this, DocumentOwnershipError> {
    return this.isOwner(user.id)
      ? R.Ok(this)
      : R.Err(new DocumentOwnershipError(this.id))
  }

  // Simple RBAC: admin can do anything; owner can do anything; otherwise require explicit permission
  ensureCanRead(
    user: { id: UserType["id"]; role: "admin" | "user" },
    hasExplicitRead?: boolean,
  ): Result<this, DocumentPermissionError> {
    if (user.role === "admin" || this.isOwner(user.id) || hasExplicitRead) {
      return R.Ok(this)
    }
    return R.Err(new DocumentPermissionError(this.id, "read"))
  }

  ensureCanWrite(
    user: { id: UserType["id"]; role: "admin" | "user" },
    hasExplicitWrite?: boolean,
  ): Result<this, DocumentPermissionError> {
    if (user.role === "admin" || this.isOwner(user.id) || hasExplicitWrite) {
      return R.Ok(this)
    }
    return R.Err(new DocumentPermissionError(this.id, "write"))
  }
}

