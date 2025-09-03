import type { UserEntity } from "@domain/user/user.entity"
import type { ResponseHeadersPluginContext } from "@orpc/server/plugins"
import type { AuthContext } from "@/web/utils/auth-context"

export type AppContext = ResponseHeadersPluginContext & {
  auth: AuthContext // AuthContext can be null, so have to nest it to allow usage with orpc
  rawRequest: Request // Raw Hono request for multipart handling
}

export type AuthenticatedContext = Omit<AppContext, "auth"> & {
  user: UserEntity
  rawRequest: Request // Ensure rawRequest is available in authenticated context
}
