import { CreateDocumentDto, UpdateDocumentDto } from "@application/dtos/document.dto"
import { ApplicationResult } from "@application/utils/application-result.utils"
import { Result } from "@carbonteq/fp"
import { DocumentEntity, type DocumentType, DocumentSchema } from "@domain/document/document.entity"
import { DocumentRepository, type DocumentFindFilters } from "@domain/document/document.repository"
import type {
  GetDocumentsParams,
  GetDocumentsResult,
} from "@domain/document/document.schemas"
import type { UserEntity } from "@domain/user/user.entity"
import type { PaginationParams } from "@domain/utils"
import { FpUtils } from "@domain/utils/fp-utils"
import { DEFAULT_LIMIT, DEFAULT_PAGE, DEFAULT_SORT_ORDER } from "@domain/utils/pagination.utils"
import { Schema as S } from "effect"
import { autoInjectable } from "tsyringe"

@autoInjectable()
export class DocumentWorkflows {
  constructor(private readonly documentRepo: DocumentRepository) {}

  async list(user: UserEntity, params: GetDocumentsParams) {
    const filters: DocumentFindFilters = {
      // Only filter by ownerId for non-admin users
      ownerId: user.role === "admin" ? undefined : user.id,
      search: params.filters.search,
      tags: params.filters.tags ? [...params.filters.tags] : undefined,
      since: params.filters.sinceMs ? new Date(Date.now() - params.filters.sinceMs) : undefined,
    }
    const p = params.pagination ?? {}
    const pagination: PaginationParams = {
      page: p.page !== undefined ? Number(p.page) : DEFAULT_PAGE,
      limit: p.limit !== undefined ? Number(p.limit) : DEFAULT_LIMIT,
      sortOrder: p.sortOrder ?? DEFAULT_SORT_ORDER,
    }

    const res = await this.documentRepo.findWithFilters(filters, pagination)
    const encoded = res.flatMap(FpUtils.paginatedSerialize)
    type DocumentEncoded = S.Schema.Encoded<typeof DocumentSchema>
    type DocumentPublic = Omit<DocumentEncoded, "ownerId">
    const omitOwner = (d: DocumentEncoded): DocumentPublic => {
      const { ownerId: _omit, ...rest } = d
      return rest
    }
    const shaped = encoded.map((p) => ({
      ...p,
      items: p.items.map(omitOwner),
    }))
    return ApplicationResult.fromResult(shaped)
  }

  async get(user: UserEntity, id: DocumentType["id"]) {
    const res = await this.documentRepo.findById(id)
    const data = await res
      .flatMap((doc) => doc.ensureCanRead(user))
      .flatMap(FpUtils.serialized)
      .map((d) => {
        type DocumentEncoded = S.Schema.Encoded<typeof DocumentSchema>
        type DocumentPublic = Omit<DocumentEncoded, "ownerId">
        const { ownerId: _omit, ...rest } = d as DocumentEncoded
        return rest as DocumentPublic
      })
      .toPromise()
    return ApplicationResult.fromResult(data)
  }

  async create(dto: CreateDocumentDto, user: UserEntity) {
    const { body } = dto.data
    const entity = DocumentEntity.create(
      {
        name: body.name,
        storageKey: body.storageKey,
        size: body.size,
        mimeType: body.mimeType,
        tags: body.tags,
        metadata: body.metadata,
      },
      user.id,
    )
    const res = await this.documentRepo.create(entity)
    const shaped = res
      .flatMap(FpUtils.serialized)
      .map((d) => {
        type DocumentEncoded = S.Schema.Encoded<typeof DocumentSchema>
        type DocumentPublic = Omit<DocumentEncoded, "ownerId">
        const { ownerId: _omit, ...rest } = d as DocumentEncoded
        return rest as DocumentPublic
      })
    return ApplicationResult.fromResult(shaped)
  }

  async update(dto: UpdateDocumentDto, user: UserEntity) {
    const { params, body } = dto.data
    const found = await this.documentRepo.findById(params.id)
    const validated = await found
      .flatMap((doc) => doc.ensureCanWrite(user))
      .flatMap(FpUtils.serialized)
      .map((encoded) => ({ ...encoded, ...body, updatedAt: new Date() }))
      .flatMap(DocumentEntity.fromEncoded)
      .toPromise()

    if (validated.isErr()) {
      return ApplicationResult.fromResult(validated)
    }

    const saved = await this.documentRepo.update(validated.unwrap())
    const shaped = saved
      .flatMap(FpUtils.serialized)
      .map((d) => {
        type DocumentEncoded = S.Schema.Encoded<typeof DocumentSchema>
        type DocumentPublic = Omit<DocumentEncoded, "ownerId">
        const { ownerId: _omit, ...rest } = d as DocumentEncoded
        return rest as DocumentPublic
      })
    return ApplicationResult.fromResult(shaped)
  }

  async remove(user: UserEntity, id: DocumentType["id"]) {
    const found = await this.documentRepo.findById(id)
    const allowed = await found
      .flatMap((doc) => doc.ensureCanWrite(user))
      .map((doc) => doc.id)
      .toPromise()

    if (allowed.isErr()) {
      return ApplicationResult.fromResult(allowed)
    }

    const del = await this.documentRepo.delete(allowed.unwrap())
    const shaped = del.map(() => ({ id }))
    return ApplicationResult.fromResult(shaped)
  }
}

