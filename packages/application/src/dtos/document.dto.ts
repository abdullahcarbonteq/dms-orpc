import { simpleSchemaDto } from "@application/utils/validation.utils"
import { DocumentSchema } from "@domain/document/document.entity"
import { NewDocumentWithOwnerSchema } from "@domain/document/document.schemas"
import { Schema as S } from "effect"

const CreateDocumentDtoSchema = S.Struct({ 
  body: NewDocumentWithOwnerSchema.pipe(S.omit("ownerId")) 
})

export class CreateDocumentDto extends simpleSchemaDto(
  "CreateDocumentDto",
  CreateDocumentDtoSchema,
) {}

const UpdateDocumentDtoSchema = S.Struct({
  params: S.Struct({ id: DocumentSchema.id }),
  body: S.partialWith(
    S.Struct({
      name: S.String,
      tags: S.Array(S.String),
      metadata: S.Record({ key: S.String, value: S.String }),
    }),
    { exact: true },
  ),
})

export class UpdateDocumentDto extends simpleSchemaDto(
  "UpdateDocumentDto",
  UpdateDocumentDtoSchema,
) {}

