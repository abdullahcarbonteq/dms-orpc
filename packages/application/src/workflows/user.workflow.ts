import { UpdateUserRoleDto } from "@application/dtos/user.dto"
import { ApplicationResult } from "@application/utils/application-result.utils"
import type { UserEntity, UserType } from "@domain/user/user.entity"
import { UserRepository } from "@domain/user/user.repository"
import { ForbiddenError } from "@domain/utils/base.errors"
import { FpUtils } from "@domain/utils/fp-utils"
import { autoInjectable } from "tsyringe"

@autoInjectable()
export class UserWorkflows {
  constructor(private readonly userRepo?: UserRepository) {}

  async updateRole(actor: UserEntity, dto: UpdateUserRoleDto) {
    if (actor.role !== "admin") {
      return ApplicationResult.Err(new ForbiddenError("Admin role required"))
    }

    const { id } = dto.data.params
    const { role } = dto.data.body

    // Guard: cannot demote the last admin
    if (role === "user") {
      const adminCount = await this.userRepo!.countByRole("admin")
      if (adminCount <= 1) {
        // Check if the target user is an admin
        const targetUser = await this.userRepo!.findById(id)
        if (targetUser.isOk() && targetUser.unwrap().role === "admin") {
          return ApplicationResult.Err(new ForbiddenError("Cannot demote the last admin"))
        }
      }
    }

    const updated = await this.userRepo!.update(id, { role })
    const shaped = updated.map((u) => ({ id: u.id, role: u.role }))
    return ApplicationResult.fromResult(shaped)
  }

  async list(actor: UserEntity, filters: { search?: string; role?: "admin" | "user" | "" }, pagination: { page: number; limit: number }) {
    if (actor.role !== "admin") {
      return ApplicationResult.Err(new ForbiddenError("Admin role required"))
    }

    // Convert empty string to undefined for filtering
    const processedFilters = {
      ...filters,
      role: filters.role === "" ? undefined : filters.role
    }

    const result = await this.userRepo!.findWithFilters(processedFilters, pagination)
    const encoded = result.flatMap(FpUtils.paginatedSerialize)
    return ApplicationResult.fromResult(encoded)
  }

  async getById(actor: UserEntity, id: string) {
    // Convert string to branded UUID type for comparison
    const brandedId = id as UserType["id"]
    
    // Admin can get any user, regular users can only get themselves
    if (actor.role !== "admin" && actor.id !== brandedId) {
      return ApplicationResult.Err(new ForbiddenError("Access denied"))
    }

    const result = await this.userRepo!.findById(brandedId)
    const encoded = result.flatMap(user => user.serialize())
    return ApplicationResult.fromResult(encoded)
  }
}

