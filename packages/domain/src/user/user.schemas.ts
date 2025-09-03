import { Schema as S } from "effect"
import { UserSchema } from "./user.entity"
import { PaginatedResultSchema, PaginationParamsSchema } from "@domain/utils/pagination.utils"

// User public schema (same as UserSchema since it doesn't contain sensitive data)
export const UserPublicSchema = UserSchema

// List users input schema
export const ListUsersInputSchema = S.Struct({
  filters: S.Struct({
    search: S.optional(S.String),
    role: S.optional(S.Union(S.Literal("admin"), S.Literal("user"), S.Literal(""))),
  }),
  pagination: S.optional(PaginationParamsSchema),
})

// Paginated users result schema
export const PaginatedUsersSchema = PaginatedResultSchema(
  S.encodedSchema(UserPublicSchema),
)

// Get user by ID input schema
export const GetUserInputSchema = S.Struct({
  params: S.Struct({ id: UserSchema.id }),
})

// Update user role input schema
export const UpdateUserRoleInputSchema = S.Struct({
  params: S.Struct({ id: UserSchema.id }),
  body: S.Struct({ role: S.Union(S.Literal("admin"), S.Literal("user")) }),
})

// Update user role output schema
export const UpdateUserRoleOutputSchema = S.Struct({
  id: UserSchema.id,
  role: S.Union(S.Literal("admin"), S.Literal("user")),
})

// Revoke user sessions input schema
export const RevokeUserSessionsInputSchema = S.Struct({
  params: S.Struct({ id: UserSchema.id }),
})

// Revoke user sessions output schema
export const RevokeUserSessionsOutputSchema = S.Struct({
  revoked: S.Boolean,
})