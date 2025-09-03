import { appAuthenticatedBase } from "@contract/utils/oc.base"
import type { UserEncoded } from "@domain/user/user.entity"
import { type } from "@orpc/contract"
import { Schema as S } from "effect"
import {
  ListUsersInputSchema,
  PaginatedUsersSchema,
  GetUserInputSchema,
  UserPublicSchema,
  UpdateUserRoleInputSchema,
  UpdateUserRoleOutputSchema,
  RevokeUserSessionsInputSchema,
  RevokeUserSessionsOutputSchema,
} from "@domain/user/user.schemas"

const userBase = appAuthenticatedBase

export const whoami = userBase
  .route({
    method: "GET",
    path: "/user/whoami",
    summary: "Get current user",
    tags: ["user"],
  })
  .input(type<void>())
  .output(type<UserEncoded>())

// Update user role (admin only)
export const updateUserRole = userBase
  .route({
    method: "PATCH",
    path: "/users/:id/role",
    summary: "Update user role (admin only)",
    tags: ["user"],
    inputStructure: "detailed",
  })
  .input(S.standardSchemaV1(UpdateUserRoleInputSchema))
  .output(S.standardSchemaV1(UpdateUserRoleOutputSchema))

// List users (admin only)
export const listUsers = userBase
  .route({ method: "GET", path: "/users", summary: "List users", tags: ["user"] })
  .input(S.standardSchemaV1(ListUsersInputSchema))
  .output(S.standardSchemaV1(PaginatedUsersSchema))

// Get user by id (admin or self)
export const getUser = userBase
  .route({
    method: "GET",
    path: "/users/:id",
    summary: "Get user by id",
    tags: ["user"],
    inputStructure: "detailed",
  })
  .input(S.standardSchemaV1(GetUserInputSchema))
  .output(S.standardSchemaV1(UserPublicSchema))

// Revoke sessions for a user (admin only)
export const revokeUserSessions = userBase
  .route({
    method: "POST",
    path: "/users/:id/revoke-sessions",
    summary: "Revoke all sessions for a user (admin only)",
    tags: ["user"],
    inputStructure: "detailed",
  })
  .input(S.standardSchemaV1(RevokeUserSessionsInputSchema))
  .output(S.standardSchemaV1(RevokeUserSessionsOutputSchema))

export default { whoami, updateUserRole, listUsers, getUser, revokeUserSessions }
