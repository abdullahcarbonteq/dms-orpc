import { describe, it, expect } from "bun:test"
import { Schema as S } from "effect"
import { Option } from "@carbonteq/fp"

import {
  DocumentEntity,
  NewDocumentSchema,
} from "../src/document/document.entity"
import { UserSchema } from "../src/user/user.entity"

describe("DocumentEntity permissions", () => {
  const mkDoc = (ownerId: string) =>
    DocumentEntity.create(
      S.decodeUnknownSync(NewDocumentSchema)({
        name: "spec.pdf",
        storageKey: "docs/spec.pdf",
        size: 100,
        mimeType: "application/pdf",
        tags: [],
        metadata: {},
      }),
      ownerId,
    )

  it("owner passes ownership and write checks", () => {
    const ownerId = UserSchema.id.new()
    const doc = mkDoc(ownerId)
    const owner = { id: ownerId, role: "user" as const }

    expect(doc.isOwner(owner.id)).toBeTrue()
    expect(doc.ensureIsOwner(owner).isOk()).toBeTrue()
    expect(doc.ensureCanRead(owner).isOk()).toBeTrue()
    expect(doc.ensureCanWrite(owner).isOk()).toBeTrue()
  })

  it("non-owner without ACL fails read/write, passes with explicit flags", () => {
    const ownerId = UserSchema.id.new()
    const otherId = UserSchema.id.new()
    const doc = mkDoc(ownerId)
    const other = { id: otherId, role: "user" as const }

    expect(doc.isOwner(other.id)).toBeFalse()
    expect(doc.ensureIsOwner(other).isErr()).toBeTrue()
    expect(doc.ensureCanRead(other).isErr()).toBeTrue()
    expect(doc.ensureCanWrite(other).isErr()).toBeTrue()

    expect(doc.ensureCanRead(other, true).isOk()).toBeTrue()
    expect(doc.ensureCanWrite(other, true).isOk()).toBeTrue()
  })

  it("admin bypasses checks", () => {
    const ownerId = UserSchema.id.new()
    const doc = mkDoc(ownerId)
    const admin = { id: UserSchema.id.new(), role: "admin" as const }

    expect(doc.ensureCanRead(admin).isOk()).toBeTrue()
    expect(doc.ensureCanWrite(admin).isOk()).toBeTrue()
  })
})

