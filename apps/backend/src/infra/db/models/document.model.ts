import type { DocumentType } from "@domain/document/document.entity"
import type { UserType } from "@domain/user/user.entity"
import { relations } from "drizzle-orm"
import { boolean, integer, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core"
import { getBaseColumns } from "../db.utils"
import { user } from "./auth.model"

type UserId = UserType["id"]
type DocumentId = DocumentType["id"]

export const documents = pgTable("documents", {
  ...getBaseColumns<DocumentId>(),

  name: text("name").notNull(),
  storageKey: text("storage_key").notNull(),
  size: integer("size").notNull(),
  mimeType: text("mime_type").notNull(),
  description: text("description"),
  ownerId: uuid("owner_id").$type<UserId>().notNull().references(() => user.id, { onDelete: "cascade" }),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  metadata: jsonb("metadata").$type<Record<string, string>>().notNull().default({}),
})

export const documentRelations = relations(documents, ({ one }) => ({
  owner: one(user, { fields: [documents.ownerId], references: [user.id] }),
}))

