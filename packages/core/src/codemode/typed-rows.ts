import { isDeepStrictEqual } from "node:util"

const schemas = new WeakMap<object, unknown>()
const record = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

// Only the validated SEP adapter registers values. No tags on program objects.
export function rememberResult(value: unknown, schema: unknown) {
  if (process.env.OPENCODE_SEP3676_ROWS === "1" && typeof value === "object" && value !== null)
    schemas.set(value, schema)
}

// Scoped to one execute. The sandbox copies values, so compare whole arrays at the display boundary.
export function typedRows() {
  const candidates: unknown[][] = []
  function visit(value: unknown, schema: unknown) {
    if (!record(schema) || candidates.length >= 32) return
    if (schema.type === "object" && record(schema.properties) && record(value)) {
      for (const [key, child] of Object.entries(schema.properties)) {
        if (Object.hasOwn(value, key)) visit(value[key], child)
      }
    }
    if (
      schema.type === "array" &&
      record(schema.items) &&
      schema.items.type === "object" &&
      Array.isArray(value) &&
      value.length >= 3 &&
      value.every(record)
    )
      candidates.push(value)
  }
  return {
    collect(value: unknown) {
      if (typeof value === "object" && value !== null) visit(value, schemas.get(value))
    },
    render(value: unknown) {
      if (!candidates.length) return undefined
      let changed = false
      const text = JSON.stringify(value, (_, item: unknown) => {
        if (
          !Array.isArray(item) ||
          !candidates.some((rows) => rows.length === item.length && isDeepStrictEqual(rows, item))
        )
          return item
        const columns = Object.keys(item[0])
        if (
          !columns.length ||
          !item.every(
            (row) => Object.keys(row).length === columns.length && columns.every((key) => Object.hasOwn(row, key)),
          )
        )
          return item
        const table = { columns, rows: item.map((row) => columns.map((key) => row[key])) }
        if (JSON.stringify(table).length + 100 >= JSON.stringify(item).length) return item
        changed = true
        return table
      })
      return changed
        ? "Display only: {columns,rows} represents an array of records in column order.\n" + text
        : undefined
    },
  }
}
