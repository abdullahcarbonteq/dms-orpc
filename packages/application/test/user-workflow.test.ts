import "reflect-metadata"
import { describe, it, expect, beforeEach } from "bun:test"
import { UserWorkflows } from "../src/workflows/user.workflow"
import { UserEntity, UserSchema } from "@domain/user/user.entity"
import { UserRepository } from "@domain/user/user.repository"
import { UserNotFoundError } from "@domain/user/user.errors"
import { ForbiddenError } from "@domain/utils/base.errors"
import { ApplicationResult } from "../src/utils/application-result.utils"
import { Result as R, Option } from "@carbonteq/fp"
import { Schema as S } from "effect"
import { v4 as uuidv4 } from "uuid"
import { DateTime } from "@domain/utils/refined-types"

// Mock repository
class MockUserRepository extends UserRepository {
  private users = new Map<string, UserEntity>()
  private nextId = 1

  async create(entity: UserEntity) {
    const id = uuidv4() as any
    const entityData = entity.serialize().unwrap()
    const newEntity = UserEntity.from({
      ...entityData,
      id,
      email: entity.email, // Preserve the original email field
      image: entity.image, // Preserve the original image field
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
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
    
    const userData = user.serialize().unwrap()
    const updated = UserEntity.from({
      ...userData,
      ...updates,
      image: user.image, // Use the original entity's image field directly
      updatedAt: DateTime.now(),
    })
    this.users.set(id, updated)
    return R.Ok(updated)
  }

  async delete(id: any) {
    if (!this.users.has(id)) return R.Err(new UserNotFoundError(id))
    this.users.delete(id)
    return R.Ok(undefined)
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
    const offset = (page - 1) * limit
    const items = filteredUsers.slice(offset, offset + limit)

    return R.Ok({
      items,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      hasNext: offset + limit < totalCount,
      hasPrevious: page > 1,
    })
  }

  async countByRole(role: any) {
    return Array.from(this.users.values()).filter(u => u.role === role).length
  }
}

describe("UserWorkflows Application Layer", () => {
  let workflows: UserWorkflows
  let mockRepo: MockUserRepository
  let adminUser: UserEntity
  let regularUser: UserEntity

  beforeEach(() => {
    mockRepo = new MockUserRepository()
    workflows = new UserWorkflows(mockRepo)
    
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

  describe("ApplicationResult integration", () => {
    it("returns ApplicationResult.Ok for successful operations", async () => {
      const createResult = await mockRepo.create(regularUser)
      const userId = createResult.unwrap().id

      const dto = {
        data: {
          params: { id: userId as any },
          body: { role: "admin" as const },
        },
      }

      const result = await workflows.updateRole(adminUser, dto)

      expect(result).toBeInstanceOf(ApplicationResult)
      expect(result.isOk()).toBe(true)
      expect(result.unwrap()).toBeDefined()
    })

    it("returns ApplicationResult.Err for failed operations", async () => {
      const dto = {
        data: {
          params: { id: "non-existent" as any },
          body: { role: "admin" as const },
        },
      }

      const result = await workflows.updateRole(regularUser, dto)

      expect(result).toBeInstanceOf(ApplicationResult)
      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeDefined()
    })
  })

  describe("Authorization logic", () => {
    it("enforces admin-only access for role updates", async () => {
      const dto = {
        data: {
          params: { id: "some-id" as any },
          body: { role: "admin" as const },
        },
      }

      const result = await workflows.updateRole(regularUser, dto)

      expect(result.isErr()).toBe(true)
      const error = result.unwrapErr()
      expect(error.message).toContain("Admin role required")
    })

    it("enforces admin-only access for user listing", async () => {
      const result = await workflows.list(regularUser, { search: "", role: undefined }, { page: 1, limit: 10 })

      expect(result.isErr()).toBe(true)
      const error = result.unwrapErr()
      expect(error.message).toContain("Admin role required")
    })

    it("allows self-access for getById", async () => {
      const createResult = await mockRepo.create(regularUser)
      const createdUser = createResult.unwrap()
      const userId = createdUser.id

      const result = await workflows.getById(createdUser, userId)

      expect(result.isOk()).toBe(true)
    })

    it("prevents cross-user access for getById", async () => {
      const createResult = await mockRepo.create(adminUser)
      const adminId = createResult.unwrap().id

      const result = await workflows.getById(regularUser, adminId)

      expect(result.isErr()).toBe(true)
      const error = result.unwrapErr()
      expect(error.message).toContain("Access denied")
    })
  })

  describe("Business logic", () => {
    it("prevents demoting the last admin", async () => {
      const createResult = await mockRepo.create(adminUser)
      const adminId = createResult.unwrap().id

      const dto = {
        data: {
          params: { id: adminId },
          body: { role: "user" as const },
        },
      }

      const result = await workflows.updateRole(adminUser, dto)

      expect(result.isErr()).toBe(true)
      const error = result.unwrapErr()
      expect(error.message).toContain("Cannot demote the last admin")
    })

    it("allows demoting admin when multiple admins exist", async () => {
      // Create two admin users
      const admin1 = UserEntity.from({
        ...UserSchema.baseInit(),
        name: "Admin 1",
        email: "admin1@example.com" as any,
        emailVerified: false,
        image: Option.None,
        role: "admin",
      })
      const admin2 = UserEntity.from({
        ...UserSchema.baseInit(),
        name: "Admin 2",
        email: "admin2@example.com" as any,
        emailVerified: false,
        image: Option.None,
        role: "admin",
      })

      await mockRepo.create(admin1)
      const createResult2 = await mockRepo.create(admin2)
      const admin2Id = createResult2.unwrap().id

      const dto = {
        data: {
          params: { id: admin2Id },
          body: { role: "user" as const },
        },
      }

      const result = await workflows.updateRole(admin1, dto)

      expect(result.isOk()).toBe(true)
      const updated = result.unwrap()
      expect(updated.role).toBe("user")
    })
  })

  describe("Data transformation", () => {
    it("returns only id and role for role updates", async () => {
      const createResult = await mockRepo.create(regularUser)
      const userId = createResult.unwrap().id

      const dto = {
        data: {
          params: { id: userId as any },
          body: { role: "admin" as const },
        },
      }

      const result = await workflows.updateRole(adminUser, dto)

      expect(result.isOk()).toBe(true)
      const response = result.unwrap()
      expect(response).toEqual({
        id: userId,
        role: "admin",
      })
    })

    it("handles pagination correctly", async () => {
      // Create multiple users
      for (let i = 0; i < 3; i++) {
        const user = UserEntity.from({
          ...UserSchema.baseInit(),
          name: `User ${i}`,
          email: `user${i}@example.com` as any,
          emailVerified: false,
          image: Option.None,
          role: "user",
        })
        await mockRepo.create(user)
      }

      const result = await workflows.list(adminUser, { search: "", role: undefined }, { page: 1, limit: 10 })

      expect(result.isOk()).toBe(true)
      const list = result.unwrap()
      expect(list.items).toHaveLength(3)
      expect(list.totalCount).toBe(3)
      expect(list.page).toBe(1)
      expect(list.limit).toBe(10)
    })
  })
})