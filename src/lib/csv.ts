/** A spreadsheet runs a cell that starts like a formula, so those get a quote in front to keep them as text. */
const cell = (value: string | null) => {
  const text = value ?? "";
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export const toCsv = (rows: (string | null)[][]): string => rows.map((row) => row.map(cell).join(",")).join("\r\n");
