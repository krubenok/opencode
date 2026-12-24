import { expect, test } from "bun:test"
import { rememberResult, typedRows } from "../../src/codemode/typed-rows.js"

const schema = { type: "object", properties: { records: { type: "array", items: { type: "object" } } } }
const values = () =>
  Array.from({ length: 40 }, (_, index) => ({ index, active: false, label: "", extra: null, nested: { index } }))
function fixture(records: unknown[], shape: unknown = schema) {
  const value = { records }
  const previous = process.env.OPENCODE_SEP3676_ROWS
  try {
    process.env.OPENCODE_SEP3676_ROWS = "1"
    rememberResult(value, shape)
  } finally {
    if (previous === undefined) delete process.env.OPENCODE_SEP3676_ROWS
    else process.env.OPENCODE_SEP3676_ROWS = previous
  }
  const rows = typedRows()
  rows.collect(value)
  return rows
}

test("renders only copied typed records while preserving native values", () => {
  const records = values()
  const rows = fixture(records)
  const text = rows.render({ wrapped: structuredClone(records) })!
  expect(text.length).toBeLessThan(JSON.stringify(records).length)
  const table = JSON.parse(text.split("\n")[1]!).wrapped
  expect(
    table.rows.map((row: unknown[]) =>
      Object.fromEntries(table.columns.map((key: string, i: number) => [key, row[i]])),
    ),
  ).toEqual(values())
  expect(records).toEqual(values())
  expect(rows.render(records.slice(1))).toBeUndefined()
  expect(rows.render("unchanged")).toBeUndefined()
  expect(typedRows().render(records)).toBeUndefined()
})
test("skips unregistered, dynamic, heterogeneous and small arrays", () => {
  const records = values()
  const rows = typedRows()
  rows.collect({ records })
  expect(rows.render(records)).toBeUndefined()
  expect(fixture(records, {}).render(records)).toBeUndefined()
  for (const array of [records.slice(0, 2), [...records, { index: 42 }], [...records, null]]) {
    expect(fixture(array).render(array)).toBeUndefined()
  }
})
