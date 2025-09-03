import { describe, it, expect, beforeEach } from "bun:test"
import { DocumentEntity, DocumentSchema } from "../src/document/document.entity"
import { UserEntity, UserSchema } from "../src/user/user.entity"
import { DocumentRepository } from "../src/document/document.repository"
import { DocumentNotFoundError } from "../src/document/document.errors"
import { Result as R, Option } from "@carbonteq/fp"
import { Schema as S } from "effect"
import { v4 as uuidv4 } from "uuid"

// Mock repository implementation
class MockDocumentRepository extends DocumentRepository {
  private documents = new Map<string, DocumentEntity>()
  private nextId = 1

  async create(doc: DocumentEntity) {
    const id = uuidv4() as any
    const entity = DocumentEntity.create(
      {
        ...doc.serialize().unwrap(),
        id,
        createdAt: new Date() as any,
        updatedAt: new Date() as any,
      },
      doc.ownerId,
    )
    this.documents.set(id, entity)
    return R.Ok(entity)
  }

  async findById(id: any) {
    const doc = this.documents.get(id)
    if (!doc) return R.Err(new DocumentNotFoundError(id))
    return R.Ok(doc)
  }

  async update(doc: DocumentEntity) {
    this.documents.set(doc.id, doc)
    return R.Ok(doc)
  }

  async delete(id: any) {
    if (!this.documents.has(id)) return R.Err(new DocumentNotFoundError(id))
    this.documents.delete(id)
    return R.UNIT_RESULT
  }

  async findWithFilters(filters: any, pagination: any) {
    const page = pagination?.page ?? 1
    const limit = pagination?.limit ?? 10
    const totalPages = Math.ceil(this.documents.size / limit)
    
    return R.Ok({
      items: Array.from(this.documents.values()),
      totalCount: this.documents.size,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    })
  }

  async count() {
    return this.documents.size
  }
}

describe("DocumentRepository", () => {
  let mockRepo: MockDocumentRepository
  let user: UserEntity

  beforeEach(() => {
    mockRepo = new MockDocumentRepository()
    
    user = UserEntity.from({
      ...UserSchema.baseInit(),
      name: "Test User",
      email: "test@example.com" as any,
      emailVerified: false,
      image: Option.None,
      role: "user",
    })
  })

  describe("create", () => {
    it("creates a document successfully", async () => {
      const newDoc = {
        name: "test.pdf",
        storageKey: "uploads/test.pdf",
        size: 1024,
        mimeType: "application/pdf",
        tags: ["test"],
        metadata: { project: "test" },
      }

      const entity = DocumentEntity.create(newDoc, user.id)
      const result = await mockRepo.create(entity)

      expect(result.isOk()).toBe(true)
      const doc = result.unwrap() as DocumentEntity
      expect(doc.name).toBe("test.pdf")
      expect(doc.storageKey).toBe("uploads/test.pdf")
      expect(doc.size).toBe(1024)
      expect(doc.mimeType).toBe("application/pdf")
      expect(doc.tags).toEqual(["test"])
      expect(doc.metadata).toEqual({ project: "test" })
      expect(doc.ownerId).toBe(user.id)
    })
  })

  describe("findById", () => {
    it("retrieves a document successfully", async () => {
      const newDoc = {
        name: "test.pdf",
        storageKey: "uploads/test.pdf",
        size: 1024,
        mimeType: "application/pdf",
        tags: ["test"],
        metadata: { project: "test" },
      }

      const entity = DocumentEntity.create(newDoc, user.id)
      const createResult = await mockRepo.create(entity)
      const docId = createResult.unwrap().id

      const result = await mockRepo.findById(docId)

      expect(result.isOk()).toBe(true)
      const doc = (result as any).unwrap() as DocumentEntity
      expect(doc.name).toBe("test.pdf")
      expect(doc.ownerId).toBe(user.id)
    })

    it("returns error for non-existent document", async () => {
      const result = await mockRepo.findById("non-existent" as any)

      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeInstanceOf(DocumentNotFoundError)
    })
  })

  describe("update", () => {
    it("updates a document successfully", async () => {
      const newDoc = {
        name: "test.pdf",
        storageKey: "uploads/test.pdf",
        size: 1024,
        mimeType: "application/pdf",
        tags: ["test"],
        metadata: { project: "test" },
      }

      const entity = DocumentEntity.create(newDoc, user.id)
      const createResult = await mockRepo.create(entity)
      const doc = createResult.unwrap() as DocumentEntity

      // Update the document
      const updatedDoc = DocumentEntity.from({
        ...doc,
        name: "updated.pdf",
        tags: ["updated"],
      })

      const result = await mockRepo.update(updatedDoc)

      expect(result.isOk()).toBe(true)
      const updated = result.unwrap() as DocumentEntity
      expect(updated.name).toBe("updated.pdf")
      expect(updated.tags).toEqual(["updated"])
    })
  })

  describe("delete", () => {
    it("deletes a document successfully", async () => {
      const newDoc = {
        name: "test.pdf",
        storageKey: "uploads/test.pdf",
        size: 1024,
        mimeType: "application/pdf",
        tags: ["test"],
        metadata: { project: "test" },
      }

      const entity = DocumentEntity.create(newDoc, user.id)
      const createResult = await mockRepo.create(entity)
      const docId = (createResult.unwrap() as DocumentEntity).id

      const result = await mockRepo.delete(docId)

      expect(result.isOk()).toBe(true)
      
      // Verify document is deleted
      const findResult = await mockRepo.findById(docId)
      expect(findResult.isErr()).toBe(true)
    })

    it("returns error for non-existent document", async () => {
      const result = await mockRepo.delete("non-existent" as any)

      expect(result.isErr()).toBe(true)
      expect(result.unwrapErr()).toBeInstanceOf(DocumentNotFoundError)
    })
  })

  describe("findWithFilters", () => {
    it("returns paginated results", async () => {
      // Create some documents
      for (let i = 0; i < 3; i++) {
        const newDoc = {
          name: `test${i}.pdf`,
          storageKey: `uploads/test${i}.pdf`,
          size: 1024,
          mimeType: "application/pdf",
          tags: ["test"],
          metadata: { project: "test" },
        }

        const entity = DocumentEntity.create(newDoc, user.id)
        await mockRepo.create(entity)
      }

      const result = await mockRepo.findWithFilters({}, { page: 1, limit: 10 })

      expect(result.isOk()).toBe(true)
      const list = result.unwrap() as any
      expect(list.items).toHaveLength(3)
      expect(list.totalCount).toBe(3)
      expect(list.page).toBe(1)
      expect(list.limit).toBe(10)
    })
  })

  describe("count", () => {
    it("returns correct count", async () => {
      expect(await mockRepo.count()).toBe(0)

      // Create some documents
      for (let i = 0; i < 3; i++) {
        const newDoc = {
          name: `test${i}.pdf`,
          storageKey: `uploads/test${i}.pdf`,
          size: 1024,
          mimeType: "application/pdf",
          tags: ["test"],
          metadata: { project: "test" },
        }

        const entity = DocumentEntity.create(newDoc, user.id)
        await mockRepo.create(entity)
      }

      expect(await mockRepo.count()).toBe(3)
    })
  })
})