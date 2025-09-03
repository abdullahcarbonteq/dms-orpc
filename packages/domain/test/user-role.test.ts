import { describe, it, expect } from "bun:test"
import { Option } from "@carbonteq/fp"
import { Schema as S } from "effect"
import {
  NewUserSchema,
  UserEntity,
  UserSchema,
} from "../src/user/user.entity"

describe("UserEntity role", () => {
  it("supports admin and user roles", () => {
    const encoded = S.encodeSync(UserSchema)({
      ...UserSchema.baseInit(),
      name: "Jane",
      email: "jane@example.com" as any,
      emailVerified: false,
      image: Option.None,
      role: "admin",
    })

    const entity = UserEntity.fromEncoded(encoded).unwrap()
    expect(entity.role).toBe("admin")
  })

  it("creates a new user with role via NewUserSchema", () => {
    const newUser = S.decodeUnknownSync(NewUserSchema)({
      name: "Joe",
      email: "joe@example.com",
      password: "secret12",
      role: "user",
    })

    const entity = UserEntity.from({
      ...UserSchema.baseInit(),
      ...newUser,
      emailVerified: false,
      image: Option.None,
    })

    expect(entity.role).toBe("user")
    const encoded = entity.serialize().unwrap()
    const roundtrip = UserEntity.fromEncoded(encoded).unwrap()
    expect(roundtrip.role).toBe("user")
  })

  it("rejects invalid role", () => {
    const invalid = {
      ...UserSchema.baseInit(),
      name: "Bad",
      email: "bad@example.com",
      emailVerified: false,
      image: null,
      role: "superuser",
    }

    const res = UserEntity.fromEncoded(invalid as any)
    expect(res.isErr()).toBeTrue()
  })
})

