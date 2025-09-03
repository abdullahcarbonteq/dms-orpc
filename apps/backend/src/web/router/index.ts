import { authenticated } from "../utils/orpc"
import documentRouter from "./document"
import userRouter from "./user"

export const router = {
  authenticated: authenticated.router({
    user: userRouter,
    document: documentRouter,
  }),
}

export type BackendRouter = typeof router
