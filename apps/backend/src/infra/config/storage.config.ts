import "dotenv/config"
import * as env from "env-var"

const STORAGE_DIR = env.get("STORAGE_DIR").default("./uploads").asString()
const STORAGE_KIND = env.get("STORAGE_KIND").default("local").asEnum(["local", "minio"] as const)
const MAX_UPLOAD_MB = env.get("MAX_UPLOAD_MB").default("10").asIntPositive()
const ALLOWED_MIME_TYPES = env
  .get("ALLOWED_MIME_TYPES")
  .default("application/pdf,image/png,image/jpeg")
  .asString()
  .split(",")
  .map((s) => s.trim())

const MAX_TAGS = env.get("MAX_TAGS").default("10").asIntPositive()
const MAX_DESC_LEN = env.get("MAX_DESC_LEN").default("500").asIntPositive()

export default {
  STORAGE_DIR,
  STORAGE_KIND,
  MAX_UPLOAD_MB,
  ALLOWED_MIME_TYPES,
  MAX_TAGS,
  MAX_DESC_LEN,
  MINIO: {
    ENDPOINT: env.get("MINIO_ENDPOINT").default("127.0.0.1").asString(),
    PORT: env.get("MINIO_PORT").default("9000").asIntPositive(),
    USE_SSL: env.get("MINIO_USE_SSL").default("false").asBoolStrict(),
    ACCESS_KEY: env.get("MINIO_ACCESS_KEY").default("").asString(),
    SECRET_KEY: env.get("MINIO_SECRET_KEY").default("").asString(),
    BUCKET: env.get("MINIO_BUCKET").default("dms").asString(),
    SIGN_TTL_SECONDS: env.get("MINIO_SIGN_TTL_SECONDS").default("600").asIntPositive(),
  },
} as const

