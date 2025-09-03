import { describe, it, expect, beforeEach } from "bun:test"
import { UserEntity, UserSchema } from "../src/user/user.entity"
import { UserRepository } from "../src/user/user.repository"
import { UserNotFoundError } from "../src/user/user.errors"
import { Result as R, Option } from "@carbonteq/fp"
import { Schema as S } from "effect"

// Mock repository implementation
class MockUserRepository extends UserRepository {
  private users = new Map<string, UserEntity>()
  private nextId = 1

  async create(entity: UserEntity) {
    const id = `user-${this.nextId++}` as any
    const serialized = entity.serialize().unwrap()
    const newEntity = UserEntity.from({
      ...serialized,
      id,
      email: serialized.email as any,
      image: serialized.image as any,
      createdAt: new Date() as any,
      updatedAt: new Date() as any,
    })
    this.users.set(id, newEntity)
    return R.Ok(newEntity)
  }

  async findById(id: any) {
    const user = this.users.get(id)
    if (!user) return R.Err(new UserNotFoundError(id))
    return R.Ok(user)
  }

  async findByEmail(email: any) {
    for (const user of this.users.values()) {
      if (user.email === email) return R.Ok(user)
    }
    return R.Err(new UserNotFoundError(email))
  }

  async update(id: any, updates: any) {
    const user = this.users.get(id)
    if (!user) return R.Err(new UserNotFoundError(id))
    
    // Create a new user entity with the updates
    const updated = UserEntity.from({
      ...user,
      ...updates,
      updatedAt: new Date(),
    })
    this.users.set(id, updated)
    return R.Ok(updated)
  }

  async delete(id: any) {
    if (!this.users.has(id)) return R.Err(new UserNotFoundError(id))
    this.users.delete(id)
    return R.Ok(undefined as void)
  }

  async exists(id: any) {
    return this.users.has(id)
  }

  async existsByEmail(email: any) {
    for (const user of this.users.values()) {
      if (user.email === email) return true
    }
    return false
  }

  async findWithFilters(filters: any, pagination: any) {
    let filteredUsers = Array.from(this.users.values())
    
    if (filters.search) {
      filteredUsers = filteredUsers.filter(u => 
        u.name.toLowerCase().includes(filters.search.toLowerCase())
      )
    }
    
    if (filters.role) {
      filteredUsers = filteredUsers.filter(u => u.role === filters.role)
    }

    const totalCount = filteredUsers.length
    const page = pagination.page || 1
    const limit = pagination.limit || 10
    const totalPages = Math.ceil(totalCount / limit)
    const offset = (page - 1) * limit
    const items = filteredUsers.slice(offset, offset + limit)

    return R.Ok({
      items,
      totalCount,
      page,
      limit,
      totalPages,
      hasNext: offset + limit < totalCount,
      hasPrevious: page > 1,
    })
  }

  async countByRole(role: any) {
    return Array.from(this.users.values()).filter(u => u.role === role).length
  }
}

describe("UserRepository", () => {
  let mockRepo: MockUserRepository
  let adminUser: UserEntity
  let regularUser: UserEntity

  beforeEach(() => {
    mockRepo = new MockUserRepository()
    
    adminUser = UserEntity.from({
      ...UserSchema.baseInit(),
      name: "Admin User",
      email: "admin@example.com" as any,
      emailVerified: false,
      image: Option.None,
      role: "admin",
    })

    regularUser = UserEntity.from({
      ...UserSchema.baseInit(),
      name: "Regular User",
      email: "user@example.com" as any,
      emailVerified: false,
      image: Option.None,
      role: "user",
    })
  })

  describe("create", () => {
    it("creates a user successfully", async () => {
      const result = await mockRepo.create(adminUser)

      expect(result.isOk()).toBe(true)
      const user = (result as any).unwrap() as UserEntity
      expect(user.name).toBe("Admin User")
      expect(user.email).toBe("admin@example.com" as any)
      expect(user.role).toBe("admin")
    })
  })

  describe("findById", () => {
    it("retrieves a user successfully", async () => {
      const createResult = await mockRepo.create(adminUser)
      const userId = (createResult.unwrap() as UserEntity).id

      const result = await mockRepo.findById(userId)

      expect(result.isOk()).toBe(true)
      const user = (result as any).unwrap() as UserEntity
      expect(user.name).toBe("Admin User")
      expect(user.role).toBe("admin")
    })

    it("returns error for non-existent user", async () => {
      const result = await mockRepo.findById("non-existent" as any)

      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeInstanceOf(UserNotFoundError)
    })
  })

  describe("findByEmail", () => {
    it("retrieves a user by email successfully", async () => {
      await mockRepo.create(adminUser)

      const result = await mockRepo.findByEmail("admin@example.com" as any)

      expect(result.isOk()).toBe(true)
      const user = (result as any).unwrap() as UserEntity
      expect(user.email).toBe("admin@example.com" as any)
      expect(user.role).toBe("admin")
    })

    it("returns error for non-existent email", async () => {
      const result = await mockRepo.findByEmail("nonexistent@example.com" as any)

      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeInstanceOf(UserNotFoundError)
    })
  })

  describe("update", () => {
    it("updates a user successfully", async () => {
      const createResult = await mockRepo.create(regularUser)
      const userId = (createResult.unwrap() as UserEntity).id

      const result = await mockRepo.update(userId, { role: "admin" })

      expect(result.isOk()).toBe(true)
      const user = (result as any).unwrap() as UserEntity
      expect(user.role).toBe("admin")
    })

    it("returns error for non-existent user", async () => {
      const result = await mockRepo.update("non-existent" as any, { role: "admin" })

      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeInstanceOf(UserNotFoundError)
    })
  })

  describe("delete", () => {
    it("deletes a user successfully", async () => {
      const createResult = await mockRepo.create(regularUser)
      const userId = (createResult.unwrap() as UserEntity).id

      const result = await mockRepo.delete(userId)

      expect(result.isOk()).toBe(true)
      
      // Verify user is deleted
      const findResult = await mockRepo.findById(userId)
      expect(findResult.isErr()).toBe(true)
    })

    it("returns error for non-existent user", async () => {
      const result = await mockRepo.delete("non-existent" as any)

      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeInstanceOf(UserNotFoundError)
    })
  })

  describe("exists", () => {
    it("returns true for existing user", async () => {
      const createResult = await mockRepo.create(regularUser)
      const userId = (createResult.unwrap() as UserEntity).id

      const result = await mockRepo.exists(userId)

      expect(result).toBe(true)
    })

    it("returns false for non-existent user", async () => {
      const result = await mockRepo.exists("non-existent" as any)

      expect(result).toBe(false)
    })
  })

  describe("existsByEmail", () => {
    it("returns true for existing email", async () => {
      await mockRepo.create(adminUser)

      const result = await mockRepo.existsByEmail("admin@example.com")

      expect(result).toBe(true)
    })

    it("returns false for non-existent email", async () => {
      const result = await mockRepo.existsByEmail("nonexistent@example.com")

      expect(result).toBe(false)
    })
  })

  describe("findWithFilters", () => {
    it("returns paginated results", async () => {
      await mockRepo.create(adminUser)
      await mockRepo.create(regularUser)

      const result = await mockRepo.findWithFilters({}, { page: 1, limit: 10 })

      expect(result.isOk()).toBe(true)
      const list = result.unwrap() as any
      expect(list.items).toHaveLength(2)
      expect(list.totalCount).toBe(2)
      expect(list.page).toBe(1)
      expect(list.limit).toBe(10)
    })

    it("filters by role", async () => {
      await mockRepo.create(adminUser)
      await mockRepo.create(regularUser)

      const result = await mockRepo.findWithFilters({ role: "admin" }, { page: 1, limit: 10 })

      expect(result.isOk()).toBe(true)
      const list = result.unwrap() as any
      expect(list.items).toHaveLength(1)
      expect(list.items[0].role).toBe("admin")
    })

    it("searches by name", async () => {
      await mockRepo.create(adminUser)
      await mockRepo.create(regularUser)

      const result = await mockRepo.findWithFilters({ search: "Admin" }, { page: 1, limit: 10 })

      expect(result.isOk()).toBe(true)
      const list = result.unwrap() as any
      expect(list.items).toHaveLength(1)
      expect(list.items[0].name).toBe("Admin User")
    })
  })

  describe("countByRole", () => {
    it("returns correct count for role", async () => {
      await mockRepo.create(adminUser)
      await mockRepo.create(regularUser)

      expect(await mockRepo.countByRole("admin")).toBe(1)
      expect(await mockRepo.countByRole("user")).toBe(1)
    })
  })
})