/** Builds "col = $n" fragments from a fixed column map (column names are never user-supplied). */
export function buildUpdate(fields: Record<string, unknown>, columnMap: Record<string, string>) {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(columnMap)) {
    if (fields[key] !== undefined) {
      values.push(fields[key] === "" ? null : fields[key]);
      sets.push(`${column} = $${values.length}`);
    }
  }
  return { sets, values };
}