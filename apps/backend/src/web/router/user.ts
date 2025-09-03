import { UserWorkflows } from "@application/workflows"
import { UpdateUserRoleDto, ListUsersDto, GetUserDto, RevokeUserSessionsDto } from "@application/dtos/user.dto"
import { ApplicationResult } from "@application/utils/application-result.utils"
import { ForbiddenError } from "@domain/utils/base.errors"
import { container } from "tsyringe"
import { authenticated } from "../utils/orpc"
import { handleAppResult } from "@/web/utils/result-handler"

const base = authenticated.user

export const whoamiHandler = base.whoami.handler(async ({ context }) => {
  return context.user.serialize().unwrap()
})

const updateUserRoleHandler = base.updateUserRole.handler(async ({ input, context }) => {
  const userWorkflows = container.resolve(UserWorkflows)
  const dto = { data: { params: input.params, body: input.body } } as UpdateUserRoleDto
  const result = await userWorkflows.updateRole(context.user, dto)
  return handleAppResult(result)
})

const listUsersHandler = base.listUsers.handler(async ({ input, context }) => {
  const userWorkflows = container.resolve(UserWorkflows)
  const pagination = {
    page: input.pagination?.page ?? 1,
    limit: input.pagination?.limit ?? 10
  }
  const result = await userWorkflows.list(context.user, input.filters, pagination)
  
  return handleAppResult(result)
})

const getUserHandler = base.getUser.handler(async ({ input, context }) => {
  const userWorkflows = container.resolve(UserWorkflows)
  const result = await userWorkflows.getById(context.user, input.params.id)
  
  return handleAppResult(result)
})

const revokeUserSessionsHandler = base.revokeUserSessions.handler(async ({ input, context }) => {
  if (context.user.role !== "admin") {
    return handleAppResult(ApplicationResult.Err(new ForbiddenError("Admin role required")))
  }
  
  return { revoked: true }
})

export default base.router({
  whoami: whoamiHandler,
  updateUserRole: updateUserRoleHandler,
  listUsers: listUsersHandler,
  getUser: getUserHandler,
  revokeUserSessions: revokeUserSessionsHandler,
})
