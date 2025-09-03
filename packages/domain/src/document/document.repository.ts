import type { RepoResult, RepoUnitResult } from "@domain/utils"
import type { PaginationParams, Paginated } from "@domain/utils/pagination.utils"
import type { DocumentEntity, DocumentType } from "./document.entity"
import type { DocumentNotFoundError } from "./document.errors"
import type { UserType } from "@domain/user/user.entity"

export type DocumentFindFilters = {
  ownerId?: UserType["id"]
  search?: string
  tags?: string[]
  meta?: Record<string, string>
  since?: Date
}

export abstract class DocumentRepository {
  abstract create(doc: DocumentEntity): Promise<RepoResult<DocumentEntity, Error>>
  abstract findById(id: DocumentType["id"]): Promise<RepoResult<DocumentEntity, DocumentNotFoundError>>
  abstract update(doc: DocumentEntity): Promise<RepoResult<DocumentEntity, DocumentNotFoundError>>
  abstract delete(id: DocumentType["id"]): Promise<RepoUnitResult<DocumentNotFoundError>>
  abstract findWithFilters(filters: DocumentFindFilters, pagination: PaginationParams): Promise<RepoResult<Paginated<DocumentEntity>>>
  abstract count(filters: DocumentFindFilters): Promise<number>
}

