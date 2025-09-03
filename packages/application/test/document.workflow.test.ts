import "reflect-metadata"
import { describe, it, expect, beforeEach, mock } from "bun:test"
import { DocumentWorkflows } from "../src/workflows/document.workflow"
import { DocumentEntity, type DocumentType } from "@domain/document/document.entity"
import { DocumentRepository } from "@domain/document/document.repository"
import { UserEntity } from "@domain/user/user.entity"
import { Result } from "@carbonteq/fp"
import { CreateDocumentDto, UpdateDocumentDto } from "../src/dtos/document.dto"
import type { PaginationParams } from "@domain/utils"
import { DEFAULT_LIMIT, DEFAULT_PAGE, DEFAULT_SORT_ORDER } from "@domain/utils"
import { Option } from "@carbonteq/fp"
import { v4 as uuidv4 } from "uuid"
import { DateTime } from "@domain/utils/refined-types"

// Mock the DocumentRepository
const mockDocumentRepo = {
  findWithFilters: mock(),
  findById: mock(),
  create: mock(),
  update: mock(),
  delete: mock(),
  count: mock(),
} as any

// Helper function to create proper mock entities
const createMockUser = (): UserEntity => ({
  id: uuidv4() as any,
  email: "test@example.com" as any,
  name: "Test User",
  role: "user" as any,
  createdAt: DateTime.now(),
  updatedAt: DateTime.now(),
} as UserEntity)

const createMockDocumentEntity = (ownerId?: string): DocumentEntity => {
  const userId = ownerId || mockUser.id
  const documentData: DocumentType = {
    id: uuidv4() as any,
    name: "test-document.pdf",
    storageKey: `${userId}/test-document.pdf`,
    size: 1024,
    mimeType: "application/pdf",
    tags: ["test", "document"], // Ensure tags is always an array
    metadata: { description: "Test document" },
    description: Option.None, // Add missing description field
    ownerId: userId as any,
    createdAt: DateTime.now(),
    updatedAt: DateTime.now(),
  } as DocumentType
  
  return DocumentEntity.from(documentData)
}

// Create mock instances
const mockUser = createMockUser()
const mockDocumentEntity = createMockDocumentEntity()

describe("DocumentWorkflows", () => {
  let workflows: DocumentWorkflows

  beforeEach(() => {
    workflows = new DocumentWorkflows(mockDocumentRepo)
  })

  describe("list", () => {
    it("should list documents with pagination", async () => {
      const mockPaginatedResult = {
        items: [mockDocumentEntity],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      }

      mockDocumentRepo.findWithFilters.mockResolvedValue(
        Result.Ok(mockPaginatedResult)
      )

      const params = {
        filters: { search: "test", tags: ["test"], sinceMs: 86400000 },
        pagination: { page: 1, limit: 10, sortOrder: "desc" as const },
      }

      const result = await workflows.list(mockUser, params)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        const value = result.unwrap()
        expect(value.items).toHaveLength(1)
        expect(value.items[0]).not.toHaveProperty("ownerId")
        expect(value.items[0]?.name).toBe("test-document.pdf")
      }

      expect(mockDocumentRepo.findWithFilters).toHaveBeenCalledWith(
        {
          ownerId: mockUser.id,
          search: "test",
          tags: ["test"],
          since: expect.any(Date),
        },
        {
          page: 1,
          limit: 10,
          sortOrder: "desc",
        }
      )
    })

    it("should use default pagination when not provided", async () => {
      const mockPaginatedResult = {
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      }

      mockDocumentRepo.findWithFilters.mockResolvedValue(
        Result.Ok(mockPaginatedResult)
      )

      const params = {
        filters: { search: "", tags: undefined, sinceMs: undefined },
        pagination: { page: 1, limit: 10, sortOrder: "asc" as const },
      }

      await workflows.list(mockUser, params)

      expect(mockDocumentRepo.findWithFilters).toHaveBeenCalledWith(
        {
          ownerId: mockUser.id,
          search: "",
          tags: undefined,
          since: undefined,
        },
        {
          page: DEFAULT_PAGE,
          limit: DEFAULT_LIMIT,
          sortOrder: DEFAULT_SORT_ORDER,
        }
      )
    })
  })

  describe("get", () => {
    it("should get a document by id", async () => {
      const docId = mockDocumentEntity.id
      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(mockDocumentEntity))

      const result = await workflows.get(mockUser, docId)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        const value = result.unwrap()
        expect(value).not.toHaveProperty("ownerId")
        expect(value.name).toBe("test-document.pdf")
      }

      expect(mockDocumentRepo.findById).toHaveBeenCalledWith(docId)
    })

    it("should return error for non-existent document", async () => {
      const nonExistentId = uuidv4() as any
      mockDocumentRepo.findById.mockResolvedValue(
        Result.Err(new Error("Document not found"))
      )

      const result = await workflows.get(mockUser, nonExistentId)

      expect(result.isErr()).toBe(true)
    })

    it("should return error for unauthorized access", async () => {
      const otherUserId = uuidv4() as any
      const otherUserDoc = createMockDocumentEntity(otherUserId)
      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(otherUserDoc))

      const result = await workflows.get(mockUser, otherUserDoc.id)

      expect(result.isErr()).toBe(true)
    })
  })

  describe("create", () => {
    it("should create a new document", async () => {
      const createDto: CreateDocumentDto = {
        data: {
          body: {
            name: "new-document.pdf",
            storageKey: `${mockUser.id}/new-document.pdf`,
            size: 2048,
            mimeType: "application/pdf",
            tags: ["new", "document"],
            metadata: { description: "New document" },
          },
        },
      }

      const mockCreatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "new-document.pdf",
        storageKey: `${mockUser.id}/new-document.pdf`,
        size: 2048,
        mimeType: "application/pdf",
        tags: ["new", "document"], // Ensure tags is defined
        metadata: { description: "New document" },
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        ownerId: mockUser.id,
      } as DocumentType
      const mockCreatedEntity = DocumentEntity.from(mockCreatedData)

      mockDocumentRepo.create.mockResolvedValue(Result.Ok(mockCreatedEntity))

      const result = await workflows.create(createDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap()).not.toHaveProperty("ownerId")
        expect(result.unwrap().name).toBe("new-document.pdf")
        expect(result.unwrap().size).toBe(2048)
      }

      expect(mockDocumentRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "new-document.pdf",
          storageKey: `${mockUser.id}/new-document.pdf`,
          size: 2048,
          mimeType: "application/pdf",
          tags: ["new", "document"],
          metadata: { description: "New document" },
          ownerId: mockUser.id,
        })
      )
    })

    it("should return error for invalid document data", async () => {
      const invalidDto: CreateDocumentDto = {
        data: {
          body: {
            name: "", // Invalid: empty name
            storageKey: `${mockUser.id}/invalid.pdf`,
            size: -1, // Invalid: negative size
            mimeType: "application/pdf",
            tags: [],
            metadata: {},
          },
        },
      }

      // Mock should return error for invalid data
      mockDocumentRepo.create.mockResolvedValue(
        Result.Err(new Error("Validation failed: name cannot be empty, size must be positive"))
      )

      const result = await workflows.create(invalidDto, mockUser)

      expect(result.isErr()).toBe(true)
    })
  })

  describe("update", () => {
    it("should update an existing document", async () => {
      const docId = mockDocumentEntity.id
      const updateDto: UpdateDocumentDto = {
        data: {
          params: { id: docId },
          body: {
            name: "updated-document.pdf",
            tags: ["updated", "document"],
            metadata: { description: "Updated document" },
          },
        },
      }

      const mockUpdatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "updated-document.pdf",
        tags: ["updated", "document"],
        metadata: { description: "Updated document" },
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        ownerId: mockUser.id as any,
        storageKey: mockDocumentEntity.storageKey,
        size: mockDocumentEntity.size,
        mimeType: mockDocumentEntity.mimeType,
      } as DocumentType
      const mockUpdatedEntity = DocumentEntity.from(mockUpdatedData)

      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(mockDocumentEntity))
      mockDocumentRepo.update.mockResolvedValue(Result.Ok(mockUpdatedEntity))

      const result = await workflows.update(updateDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap()).not.toHaveProperty("ownerId")
        expect(result.unwrap().name).toBe("updated-document.pdf")
        expect(result.unwrap().tags).toEqual(["updated", "document"])
      }

      expect(mockDocumentRepo.findById).toHaveBeenCalledWith(docId)
      expect(mockDocumentRepo.update).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "updated-document.pdf",
          tags: ["updated", "document"],
          metadata: { description: "Updated document" },
        })
      )
    })

    it("should return error for non-existent document", async () => {
      const nonExistentId = uuidv4() as any
      const updateDto: UpdateDocumentDto = {
        data: {
          params: { id: nonExistentId },
          body: { name: "updated-name.pdf" },
        },
      }

      mockDocumentRepo.findById.mockResolvedValue(
        Result.Err(new Error("Document not found"))
      )

      const result = await workflows.update(updateDto, mockUser)

      expect(result.isErr()).toBe(true)
    })

    it("should return error for unauthorized update", async () => {
      const otherUserId = uuidv4() as any
      const otherUserDoc = createMockDocumentEntity(otherUserId)
      const updateDto: UpdateDocumentDto = {
        data: {
          params: { id: otherUserDoc.id },
          body: { name: "updated-name.pdf" },
        },
      }

      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(otherUserDoc))

      const result = await workflows.update(updateDto, mockUser)

      expect(result.isErr()).toBe(true)
    })
  })

  describe("remove", () => {
    it("should delete a document", async () => {
      const docId = mockDocumentEntity.id
      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(mockDocumentEntity))
      mockDocumentRepo.delete.mockResolvedValue(Result.Ok(undefined))

      const result = await workflows.remove(mockUser, docId)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap()).toEqual({ id: docId })
      }

      expect(mockDocumentRepo.findById).toHaveBeenCalledWith(docId)
      expect(mockDocumentRepo.delete).toHaveBeenCalledWith(docId)
    })

    it("should return error for non-existent document", async () => {
      const nonExistentId = uuidv4() as any
      mockDocumentRepo.findById.mockResolvedValue(
        Result.Err(new Error("Document not found"))
      )

      const result = await workflows.remove(mockUser, nonExistentId)

      expect(result.isErr()).toBe(true)
    })

    it("should return error for unauthorized deletion", async () => {
      const otherUserId = uuidv4() as any
      const otherUserDoc = createMockDocumentEntity(otherUserId)
      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(otherUserDoc))

      const result = await workflows.remove(mockUser, otherUserDoc.id)

      expect(result.isErr()).toBe(true)
    })
  })

  describe("edge cases and error scenarios", () => {
    it("should handle empty search results", async () => {
      const mockEmptyResult = {
        items: [],
        totalCount: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      }

      mockDocumentRepo.findWithFilters.mockResolvedValue(
        Result.Ok(mockEmptyResult)
      )

      const params = {
        filters: { search: "nonexistent", tags: undefined, sinceMs: undefined },
        pagination: { page: 1, limit: 10, sortOrder: "asc" as const },
      }

      const result = await workflows.list(mockUser, params)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap().items).toHaveLength(0)
        expect(result.unwrap().totalCount).toBe(0)
      }
    })

    it("should handle large file sizes", async () => {
      const createDto: CreateDocumentDto = {
        data: {
          body: {
            name: "large-file.pdf",
            storageKey: `${mockUser.id}/large-file.pdf`,
            size: 100 * 1024 * 1024, // 100MB
            mimeType: "application/pdf",
            tags: ["large", "file"],
            metadata: { size: "100MB" },
          },
        },
      }

      const mockCreatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "large-file.pdf",
        storageKey: `${mockUser.id}/large-file.pdf`,
        size: 100 * 1024 * 1024,
        mimeType: "application/pdf",
        tags: ["large", "file"], // Ensure tags is defined
        metadata: { size: "100MB" },
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        ownerId: mockUser.id,
      } as DocumentType
      const mockCreatedEntity = DocumentEntity.from(mockCreatedData)

      mockDocumentRepo.create.mockResolvedValue(Result.Ok(mockCreatedEntity))

      const result = await workflows.create(createDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap().size).toBe(100 * 1024 * 1024)
      }
    })

    it("should handle special characters in document names", async () => {
      const createDto: CreateDocumentDto = {
        data: {
          body: {
            name: "Document with spaces & symbols!.pdf",
            storageKey: `${mockUser.id}/special-chars.pdf`,
            size: 1024,
            mimeType: "application/pdf",
            tags: ["special", "chars"],
            metadata: { description: "File with special characters" },
          },
        },
      }

      const mockCreatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "Document with spaces & symbols!.pdf",
        storageKey: `${mockUser.id}/special-chars.pdf`,
        size: 1024,
        mimeType: "application/pdf",
        tags: ["special", "chars"], // Ensure tags is defined
        metadata: { description: "File with special characters" },
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        ownerId: mockUser.id,
      } as DocumentType
      const mockCreatedEntity = DocumentEntity.from(mockCreatedData)

      mockDocumentRepo.create.mockResolvedValue(Result.Ok(mockCreatedEntity))

      const result = await workflows.create(createDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap().name).toBe("Document with spaces & symbols!.pdf")
      }
    })

    it("should handle repository errors gracefully", async () => {
      const docId = mockDocumentEntity.id
      mockDocumentRepo.findById.mockResolvedValue(
        Result.Err(new Error("Database connection failed"))
      )

      const result = await workflows.get(mockUser, docId)

      expect(result.isErr()).toBe(true)
    })

    it("should handle partial update data", async () => {
      const docId = mockDocumentEntity.id
      const updateDto: UpdateDocumentDto = {
        data: {
          params: { id: docId },
          body: {
            name: "partially-updated.pdf",
            // Only updating name, leaving other fields unchanged
          },
        },
      }

      const mockUpdatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "partially-updated.pdf",
        updatedAt: DateTime.now(),
        tags: mockDocumentEntity.tags, // Ensure tags is defined
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        ownerId: mockUser.id as any,
        storageKey: mockDocumentEntity.storageKey,
        size: mockDocumentEntity.size,
        mimeType: mockDocumentEntity.mimeType,
        metadata: mockDocumentEntity.metadata,
      } as DocumentType
      const mockUpdatedEntity = DocumentEntity.from(mockUpdatedData)

      mockDocumentRepo.findById.mockResolvedValue(Result.Ok(mockDocumentEntity))
      mockDocumentRepo.update.mockResolvedValue(Result.Ok(mockUpdatedEntity))

      const result = await workflows.update(updateDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap().name).toBe("partially-updated.pdf")
        expect(result.unwrap().tags).toEqual(mockDocumentEntity.tags) // Should remain unchanged
      }
    })

    it("should handle empty tags array", async () => {
      const createDto: CreateDocumentDto = {
        data: {
          body: {
            name: "no-tags.pdf",
            storageKey: `${mockUser.id}/no-tags.pdf`,
            size: 1024,
            mimeType: "application/pdf",
            tags: [], // Empty tags
            metadata: {},
          },
        },
      }

      const mockCreatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "no-tags.pdf",
        storageKey: `${mockUser.id}/no-tags.pdf`,
        size: 1024,
        mimeType: "application/pdf",
        tags: [],
        metadata: {},
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        ownerId: mockUser.id,
      } as DocumentType
      const mockCreatedEntity = DocumentEntity.from(mockCreatedData)

      mockDocumentRepo.create.mockResolvedValue(Result.Ok(mockCreatedEntity))

      const result = await workflows.create(createDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap().tags).toEqual([])
      }
    })

    it("should handle complex metadata", async () => {
      const createDto: CreateDocumentDto = {
        data: {
          body: {
            name: "complex-metadata.pdf",
            storageKey: `${mockUser.id}/complex-metadata.pdf`,
            size: 1024,
            mimeType: "application/pdf",
            tags: ["complex"],
            metadata: {
              author: "John Doe",
              version: "1.0",
              department: "Engineering",
              project: "DMS",
              created_by: "automated-system",
            },
          },
        },
      }

      const mockCreatedData: DocumentType = {
        ...mockDocumentEntity.serialize(),
        name: "complex-metadata.pdf",
        storageKey: `${mockUser.id}/complex-metadata.pdf`,
        size: 1024,
        mimeType: "application/pdf",
        tags: ["complex"], // Ensure tags is defined
        metadata: {
          author: "John Doe",
          version: "1.0",
          department: "Engineering",
          project: "DMS",
          created_by: "automated-system",
        },
        description: Option.None,
        id: uuidv4() as any,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        ownerId: mockUser.id,
      } as DocumentType
      const mockCreatedEntity = DocumentEntity.from(mockCreatedData)

      mockDocumentRepo.create.mockResolvedValue(Result.Ok(mockCreatedEntity))

      const result = await workflows.create(createDto, mockUser)

      expect(result.isOk()).toBe(true)
      if (result.isOk()) {
        expect(result.unwrap().metadata).toEqual({
          author: "John Doe",
          version: "1.0",
          department: "Engineering",
          project: "DMS",
          created_by: "automated-system",
        })
      }
    })
  })
})