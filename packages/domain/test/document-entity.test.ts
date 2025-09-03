import { describe, it, expect } from "bun:test"
import { Schema as S } from "effect"

import {
  DocumentEntity,
  DocumentSchema,
  NewDocumentSchema,
} from "../src/document/document.entity"
import { UserSchema } from "../src/user/user.entity"

describe("DocumentEntity", () => {
  it("creates a document entity with base fields and ownerId", () => {
    const ownerId = UserSchema.id.new()

    const newDoc = S.decodeUnknownSync(NewDocumentSchema)({
      name: "design.pdf",
      storageKey: "tenant-a/docs/2025/09/design.pdf",
      size: 1024,
      mimeType: "application/pdf",
      tags: ["design", "spec"],
      metadata: { project: "phoenix", version: "v1" },
    })

    const entity = DocumentEntity.create(newDoc, ownerId)

    expect(entity.id).toBeDefined()
    expect(typeof (entity.createdAt as any).epochMillis).toBe("number")
    expect(typeof (entity.updatedAt as any).epochMillis).toBe("number")
    expect(entity.ownerId).toEqual(ownerId)
    expect(entity.name).toBe("design.pdf")
    expect(entity.storageKey).toContain("design.pdf")
    expect(entity.size).toBe(1024)
    expect(entity.mimeType).toBe("application/pdf")
    expect(entity.tags).toEqual(["design", "spec"])
    expect(entity.metadata).toEqual({ project: "phoenix", version: "v1" })
  })

  it("serializes and deserializes (roundtrip)", () => {
    const ownerId = UserSchema.id.new()

    const entity = DocumentEntity.create(
      S.decodeUnknownSync(NewDocumentSchema)({
        name: "arch.png",
        storageKey: "tenant-a/images/arch.png",
        size: 2048,
        mimeType: "image/png",
        tags: ["diagram"],
        metadata: { project: "phoenix" },
      }),
      ownerId,
    )

    const encoded = entity.serialize().unwrap()
    const roundtrip = DocumentEntity.fromEncoded(encoded).unwrap()

    expect(roundtrip.id).toEqual(entity.id)
    expect(roundtrip.name).toEqual("arch.png")
    expect(roundtrip.storageKey).toEqual("tenant-a/images/arch.png")
    expect(roundtrip.size).toEqual(2048)
    expect(roundtrip.mimeType).toEqual("image/png")
    expect(roundtrip.tags).toEqual(["diagram"])
    expect(roundtrip.metadata).toEqual({ project: "phoenix" })
  })

  it("fails to decode invalid payloads via schema", () => {
    // invalid: empty name, negative size
    const invalid = {
      name: "",
      storageKey: "k",
      size: -10,
      mimeType: "application/pdf",
      ownerId: UserSchema.id.new(),
      tags: [],
      metadata: {},
    }

    const res = DocumentEntity.fromEncoded(invalid as any)
    expect(res.isErr()).toBeTrue()
  })
})

