import type { ContractRouterClient } from "@orpc/contract"
import documentContract from "./document"
import userContract from "./user"

export const CONTRACT = {
  authenticated: {
    user: userContract,
    document: documentContract,
  },
}

export type AppRouterClient = ContractRouterClient<typeof CONTRACT>
