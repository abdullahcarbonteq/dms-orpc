import { Result as R } from "@carbonteq/fp"
import { UserEntity, type UserType } from "@domain/user/user.entity"
import { UserNotFoundError } from "@domain/user/user.errors"
import { UserRepository, type UserUpdateData } from "@domain/user/user.repository"
import type { PaginationParams } from "@domain/utils/pagination.utils"
import { PaginationUtils } from "@domain/utils/pagination.utils"
import { and, desc, eq, ilike, sql } from "drizzle-orm"
import { injectable } from "tsyringe"
import type { AppDatabase } from "../conn"
import { InjectDb } from "../conn"
import { user as userTable } from "@/infra/db/models/auth.model"

@injectable()
export class DrizzleUserRepository extends UserRepository {
  constructor(@InjectDb() private readonly db: AppDatabase) {
    super()
  }

  async create(entity: UserEntity) {
    const encoded = entity.serialize().unwrap()
    await this.db.insert(userTable).values({
      name: encoded.name,
      email: encoded.email,
      emailVerified: encoded.emailVerified,
      image: encoded.image ?? null,
      role: encoded.role,
    })
    return R.Ok(entity)
  }

  async findById(id: UserType["id"]) {
    const row = await this.db.query.user.findFirst({ where: eq(userTable.id, id) })
    if (!row) return R.Err(new UserNotFoundError(id))
    const role = row.role === "admin" ? ("admin" as const) : ("user" as const)
    return UserEntity.fromEncoded({ ...row, image: row.image ?? null, role })
  }

  async findByEmail(email: UserType["email"]) {
    const row = await this.db.query.user.findFirst({ where: eq(userTable.email, email) })
    if (!row) return R.Err(new UserNotFoundError(email as any))
    const role = row.role === "admin" ? ("admin" as const) : ("user" as const)
    return UserEntity.fromEncoded({ ...row, image: row.image ?? null, role })
  }

  async update(id: UserType["id"], updates: UserUpdateData) {
    const updateData = {
      ...updates,
      updatedAt: new Date(),
      image: updates.image ? (updates.image as any) : undefined,
    }
    const res = await this.db
      .update(userTable)
      .set(updateData)
      .where(eq(userTable.id, id))
      .returning()

    const row = res?.[0]
    if (!row) return R.Err(new UserNotFoundError(id))
    const role = row.role === "admin" ? ("admin" as const) : ("user" as const)
    return UserEntity.fromEncoded({ ...row, image: row.image ?? null, role })
  }

  async delete(id: UserType["id"]) {
    const res = await this.db
      .delete(userTable)
      .where(eq(userTable.id, id))
      .returning({ id: userTable.id })
    const row = res?.[0]
    if (!row) return R.Err(new UserNotFoundError(id))
    return R.Ok<void, UserNotFoundError>(undefined as void)
  }

  async exists(id: UserType["id"]) {
    const row = await this.db.query.user.findFirst({ where: eq(userTable.id, id) })
    return !!row
  }

  async existsByEmail(email: UserType["email"]) {
    const row = await this.db.query.user.findFirst({ where: eq(userTable.email, email) })
    return !!row
  }

  async findWithFilters(
    filters: { search?: string; role?: UserType["role"] },
    pagination: PaginationParams,
  ) {
    const conds: any[] = []
    if (filters.role) conds.push(eq(userTable.role, filters.role))
    if (filters.search && filters.search.trim().length > 0) {
      const q = `%${filters.search}%`
      conds.push(ilike(userTable.name, q))
    }
    const where = conds.length > 0 ? () => and(...conds) : undefined

    const { page, limit, sortOrder } = PaginationUtils.getDefaultPagination({
      page: pagination.page,
      limit: pagination.limit,
      sortOrder: pagination.sortOrder,
    })
    const offset = PaginationUtils.calculateOffset(page, limit)

    const totalCountRes = where
      ? await this.db.select({ count: sql<number>`count(*)` }).from(userTable).where(where())
      : await this.db.select({ count: sql<number>`count(*)` }).from(userTable)
    const totalCount = Number(totalCountRes[0]?.count ?? 0)

    const rows = where
      ? await this.db.select().from(userTable).where(where()).orderBy(desc(userTable.createdAt)).limit(limit).offset(offset)
      : await this.db.select().from(userTable).orderBy(desc(userTable.createdAt)).limit(limit).offset(offset)

    const items = rows.map((r) => {
      const role = r.role === "admin" ? ("admin" as const) : ("user" as const)
      return UserEntity.fromEncoded({ ...r, image: r.image ?? null, role }).unwrap()
    })

    const paginated = PaginationUtils.createPaginatedResult(items, totalCount, page, limit)
    return R.Ok(paginated)
  }

  async countByRole(role: UserType["role"]) {
    const res = await this.db.select({ count: sql<number>`count(*)` }).from(userTable).where(eq(userTable.role, role))
    return Number(res[0]?.count ?? 0)
  }
}

