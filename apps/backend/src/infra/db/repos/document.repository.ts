import { Result as R } from "@carbonteq/fp"
import { DocumentEntity, type DocumentType } from "@domain/document/document.entity"
import { DocumentNotFoundError } from "@domain/document/document.errors"
import { DocumentRepository, type DocumentFindFilters } from "@domain/document/document.repository"
import type { PaginationParams } from "@domain/utils/pagination.utils"
import { PaginationUtils } from "@domain/utils/pagination.utils"
import { FpUtils } from "@domain/utils/fp-utils"
import { and, desc, eq, gte, ilike, sql } from "drizzle-orm"
import { injectable } from "tsyringe"
import type { AppDatabase } from "../conn"
import { InjectDb } from "../conn"
import { buildFilterConditions } from "../db.utils"
import { documents } from "../models/document.model"

@injectable()
export class DrizzleDocumentRepository extends DocumentRepository {
  constructor(@InjectDb() private readonly db: AppDatabase) {
    super()
  }

  async create(doc: DocumentEntity) {
    const encoded = doc.serialize().unwrap()
    const toInsert = {
      id: encoded.id,
      createdAt: encoded.createdAt,
      updatedAt: encoded.updatedAt,
      name: encoded.name,
      storageKey: encoded.storageKey,
      size: encoded.size,
      mimeType: encoded.mimeType,
      description: encoded.description ?? null,
      ownerId: encoded.ownerId,
      tags: encoded.tags as string[],
      metadata: encoded.metadata,
    } as any
    await this.db.insert(documents).values(toInsert)

    return R.Ok(doc)
  }

  async findById(id: DocumentType["id"]) {
    const row = await this.db.query.documents.findFirst({
      where: eq(documents.id, id),
    })
    if (!row) return R.Err(new DocumentNotFoundError(id))

    const res = DocumentEntity.fromEncoded({
      ...row,
      description: row.description ?? null,
    })
    return res
  }

  async update(doc: DocumentEntity) {
    const encoded = doc.serialize().unwrap()
    await this.db
      .update(documents)
      .set({
        updatedAt: new Date(),
        name: encoded.name,
        storageKey: encoded.storageKey,
        size: encoded.size,
        mimeType: encoded.mimeType,
        description: encoded.description ?? null,
        tags: encoded.tags as string[],
        metadata: encoded.metadata,
      })
      .where(eq(documents.id, encoded.id as any))

    return R.Ok(doc)
  }

  async delete(id: DocumentType["id"]) {
    await this.db.delete(documents).where(eq(documents.id, id))
    return R.UNIT_RESULT
  }

  async findWithFilters(filters: DocumentFindFilters, paginationParams: PaginationParams) {
    const conditionsArr = buildFilterConditions(filters, {
      ownerId: (v) => eq(documents.ownerId, v),
      search: (v) => ilike(documents.name, `%${v}%`),
      since: (v) => gte(documents.createdAt, v),
      // tags/meta require JSONB filtering; keep simple for now
    })
    const where = conditionsArr.length > 0 ? and(...conditionsArr) : undefined
    // logging removed

    const pagination = PaginationUtils.getDefaultPagination({
      page: paginationParams.page,
      limit: paginationParams.limit,
      sortOrder: paginationParams.sortOrder,
    })
    const offset = PaginationUtils.calculateOffset(pagination.page, pagination.limit)

    const totalCountRes = where
      ? await this.db.select({ count: sql<number>`count(*)` }).from(documents).where(where)
      : await this.db.select({ count: sql<number>`count(*)` }).from(documents)
    const totalCount = Number(totalCountRes[0]?.count ?? 0)

    const rows = where
      ? await this.db
          .select()
          .from(documents)
          .where(where)
          .orderBy(desc(documents.createdAt))
          .limit(pagination.limit)
          .offset(offset)
      : await this.db
          .select()
          .from(documents)
          .orderBy(desc(documents.createdAt))
          .limit(pagination.limit)
          .offset(offset)

    const items = rows.map((r) =>
      DocumentEntity.fromEncoded({ ...r, description: r.description ?? null }).unwrap(),
    )

    const paginated = PaginationUtils.createPaginatedResult(
      items,
      totalCount,
      pagination.page,
      pagination.limit,
    )

    return R.Ok(paginated)
  }

  async count(filters: DocumentFindFilters) {
    const conditions = buildFilterConditions(filters, {
      ownerId: (v) => eq(documents.ownerId, v),
      search: (v) => ilike(documents.name, `%${v}%`),
      since: (v) => gte(documents.createdAt, v),
    })

    const whereCond = conditions.length > 0 ? and(...conditions) : undefined
    const countRes = whereCond
      ? await this.db
          .select({ count: sql<number>`count(*)` })
          .from(documents)
          .where(whereCond)
      : await this.db
          .select({ count: sql<number>`count(*)` })
          .from(documents)
    return Number(countRes[0]?.count ?? 0)
  }
}

