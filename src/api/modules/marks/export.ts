import type { LabMarkRosterRow } from '../../../db/mark-store.js';

const columns = [
  { header: 'MSSV', width: 18 },
  { header: 'Họ tên', width: 42 },
  { header: 'Username', width: 36 },
  { header: 'Điểm', width: 12 },
];

function markCells(row: LabMarkRosterRow) {
  return [
    row.studentNumber,
    row.displayName,
    row.username,
    row.submissionId === null ? null : row.score,
  ] as const;
}

function textCell(value: string): string {
  // Quoting protects the CSV structure. Prefix cells that a spreadsheet
  // could treat as formulas, including leading whitespace and full-width forms.
  const text =
    /^[\t\r\n]/u.test(value) || /^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(value)
      ? `'${value}`
      : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function renderLabMarksCsv(rows: readonly LabMarkRosterRow[]): string {
  const lines = [columns.map(({ header }) => header).join(',')];
  for (const row of rows) {
    const [studentNumber, displayName, username, score] = markCells(row);
    lines.push(
      [
        textCell(studentNumber ?? ''),
        textCell(displayName),
        textCell(username),
        score ?? '',
      ].join(','),
    );
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export async function renderLabMarksXlsx(
  rows: readonly LabMarkRosterRow[],
): Promise<Buffer> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Bảng điểm', {
    views: [{ state: 'frozen', ySplit: 1 }],
    properties: { defaultRowHeight: 22 },
  });
  sheet.columns = columns;
  sheet.getColumn(1).numFmt = '@';
  sheet.getColumn(2).alignment = { vertical: 'middle', wrapText: true };
  sheet.getColumn(4).numFmt = '0.00';

  const header = sheet.getRow(1);
  header.height = 28;
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.alignment = { vertical: 'middle' };
  header.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF245B54' },
  };

  for (const mark of rows) {
    const row = sheet.addRow([...markCells(mark)]);
    row.height = 22 + 15 * Math.floor([...mark.displayName].length / 38);
  }
  sheet.autoFilter = `A1:D${sheet.rowCount}`;
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
