import { z } from "zod"

function formatZodError(error: z.ZodError) {
  return Object.fromEntries(
    Object.entries(error.format()).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(", ") : (value as any)._errors?.join(", ") ?? "",
    ])
  )
}

function validateZodSchemaSync(schema: z.ZodTypeAny | undefined) {
  return (values: unknown) => {
    if (!schema) return {}
    try {
      schema.parse(values)
      return {}
    } catch (error) {
      if (error instanceof z.ZodError) {
        return formatZodError(error)
      }
      return { error: String(error) }
    }
  }
}

function validateZodSchemaAsync(schema: z.ZodTypeAny | undefined) {
  return (values: unknown) => {
    if (!schema) return Promise.resolve({})
    return schema.parseAsync(values).then(
      () => ({}),
      (error: unknown) => {
        if (error instanceof z.ZodError) {
          return formatZodError(error)
        }
        return { error: String(error) }
      }
    )
  }
}

export function validateZodSchema(schema: z.ZodTypeAny | undefined, parserType: "sync" | "async" = "async") {
  return parserType === "sync" ? validateZodSchemaSync(schema) : validateZodSchemaAsync(schema)
}
