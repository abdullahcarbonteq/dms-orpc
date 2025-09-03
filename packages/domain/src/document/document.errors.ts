import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@domain/utils/base.errors"
import type { DocumentType } from "./document.entity"

type DocumentId = DocumentType["id"]

export class DocumentNotFoundError extends NotFoundError {
  override readonly code = "DOCUMENT_NOT_FOUND" as const

  constructor(readonly documentId: DocumentId, context?: Record<string, unknown>) {
    super("Document", documentId, context)
  }
}

export class DocumentValidationError extends ValidationError {
  override readonly code = "DOCUMENT_VALIDATION_ERROR" as const
}

export class DocumentOwnershipError extends ForbiddenError {
  override readonly code = "DOCUMENT_OWNERSHIP_ERROR" as const

  constructor(readonly documentId: DocumentId, context?: Record<string, unknown>) {
    super("You are not the owner of this document", "document:owner", context)
  }
}

export class DocumentPermissionError extends ForbiddenError {
  override readonly code = "DOCUMENT_PERMISSION_ERROR" as const

  constructor(
    readonly documentId: DocumentId,
    readonly required: "read" | "write",
    context?: Record<string, unknown>,
  ) {
    super(
      `You don't have ${required} permission on this document`,
      required === "read" ? "document:read" : "document:write",
      context,
    )
  }
}

