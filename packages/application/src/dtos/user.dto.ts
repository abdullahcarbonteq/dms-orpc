import { simpleSchemaDto } from "@application/utils/validation.utils"
import { UserSchema } from "@domain/user/user.entity"
import { Schema as S } from "effect"

const UpdateUserRoleBodySchema = S.Struct({
  role: S.Union(S.Literal("admin"), S.Literal("user")),
})

const UpdateUserRoleDtoSchema = S.Struct({
  params: S.Struct({ id: UserSchema.id }),
  body: UpdateUserRoleBodySchema,
})

export class UpdateUserRoleDto extends simpleSchemaDto(
  "UpdateUserRoleDto",
  UpdateUserRoleDtoSchema,
) {}

const ListUsersDtoSchema = S.Struct({
  filters: S.Struct({
    search: S.optional(S.String),
    role: S.optional(S.Union(S.Literal("admin"), S.Literal("user"))),
  }),
  pagination: S.Struct({
    page: S.Number.pipe(S.int(), S.positive()),
    limit: S.Number.pipe(S.int(), S.positive()),
  }),
})

export class ListUsersDto extends simpleSchemaDto(
  "ListUsersDto",
  ListUsersDtoSchema,
) {}

const GetUserDtoSchema = S.Struct({
  params: S.Struct({ id: UserSchema.id }),
})

export class GetUserDto extends simpleSchemaDto(
  "GetUserDto",
  GetUserDtoSchema,
) {}

const RevokeUserSessionsDtoSchema = S.Struct({
  params: S.Struct({ id: UserSchema.id }),
})

export class RevokeUserSessionsDto extends simpleSchemaDto(
  "RevokeUserSessionsDto",
  RevokeUserSessionsDtoSchema,
) {}

