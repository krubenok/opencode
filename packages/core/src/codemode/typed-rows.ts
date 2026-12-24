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
  const candidates: { rows: unknown[]; properties: unknown }[] = []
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
      candidates.push({ rows: value, properties: schema.items.properties })
  }
  return {
    collect(value: unknown) {
      if (typeof value === "object" && value !== null) visit(value, schemas.get(value))
    },
    render(value: unknown) {
      if (!candidates.length) return undefined
      let changed = false
      let shared = false
      const text = JSON.stringify(value, (_, item: unknown) => {
        if (!Array.isArray(item)) return item
        const match = candidates.find(({ rows }) => rows.length === item.length && isDeepStrictEqual(rows, item))
        if (!match) return item
        const columns = Object.keys(item[0])
        if (
          !columns.length ||
          !item.every(
            (row) => Object.keys(row).length === columns.length && columns.every((key) => Object.hasOwn(row, key)),
          )
        )
          return item
        const tableFor = (keys: string[]) => ({ columns: keys, rows: item.map((row) => keys.map((key) => row[key])) })
        const original = tableFor(columns)
        const { properties } = match
        const fixed = columns.filter((key) => {
          if (!record(properties) || !Object.hasOwn(properties, key)) return false
          const field = properties[key]
          return (
            record(field) &&
            Object.hasOwn(field, "const") &&
            item.every((row) => isDeepStrictEqual(row[key], field.const))
          )
        })
        const compact =
          fixed.length && fixed.length < columns.length
            ? {
                ...tableFor(columns.filter((key) => !fixed.includes(key))),
                shared: Object.fromEntries(fixed.map((key) => [key, item[0][key]])),
              }
            : undefined
        const table =
          compact && JSON.stringify(compact).length + 60 < JSON.stringify(original).length ? compact : original
        if (JSON.stringify(table).length + (table === original ? 100 : 150) >= JSON.stringify(item).length) return item
        if (table !== original) shared = true
        changed = true
        return table
      })
      return changed
        ? `Display only: {columns,rows} represents an array of records in column order.${shared ? " Add shared fields to each record." : ""}\n` +
            text
        : undefined
    },
  }
}
