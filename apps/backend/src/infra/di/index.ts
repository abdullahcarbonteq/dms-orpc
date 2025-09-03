// apps/backend/src/infra/di/index.ts
import { GroceryListWorkflows, DocumentWorkflows } from "@application/workflows"
import { container } from "tsyringe"
import { registerRepositories } from "../db/repos/di"
import { LocalStorageProvider } from "@/infra/storage/local.provider"
import storageConfig from "@/infra/config/storage.config"
import { MinioStorageProvider } from "@/infra/storage/minio.provider"

const services = [] as const

export const wireDi = () => {
  registerRepositories()

  for (const service of services) {
    container.registerSingleton(service, service)
  }

  container.registerSingleton(GroceryListWorkflows, GroceryListWorkflows)
  container.registerSingleton(DocumentWorkflows, DocumentWorkflows)

  // storage provider switch
  switch (storageConfig.STORAGE_KIND) {
    case "local":
    default:
      container.register("StorageProvider", { useClass: LocalStorageProvider })
      break
    case "minio":
      container.register("StorageProvider", { useClass: MinioStorageProvider })
      break
  }
}