import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import type { Expense, Room, RoomMember, Settlement, SettlementSuggestion } from '../types';
import { computeBalances, suggestSettlements } from './finance';
import { formatMoneyExact, tsToDate } from './format';

// ---------- shared helpers ----------

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function expenseDateStr(e: Expense): string {
  if (e.expenseDateStr) return e.expenseDateStr;
  const d = e.expenseDate ? tsToDate(e.expenseDate) : null;
  return d ? format(d, 'yyyy-MM-dd') : '';
}

function splitDetail(e: Expense, currency: string): string {
  if (e.expenseType === 'individual') return `Personal · ${e.paidByName}`;
  return e.participants.map((p) => `${p.displayName} ${formatMoneyExact(p.sharePaise, currency)}`).join('; ');
}

// ---------- Excel (ExcelJS, styled) ----------

const DARK = 'FF0F172A';
const WHITE = 'FFFFFFFF';
const BORDER = 'FFE2E8F0';
const ALT = 'FFF8FAFC';
const MUTED = 'FF64748B';

function fullBorder(): ExcelJS.Borders {
  const side: ExcelJS.Border = { style: 'thin', color: { argb: BORDER } };
  return { top: side, left: side, bottom: side, right: side, diagonal: side };
}

function styleHeaderRow(row: ExcelJS.Row, count: number) {
  row.font = { bold: true, color: { argb: WHITE }, size: 11 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DARK } };
  row.alignment = { vertical: 'middle' };
  for (let c = 1; c <= count; c++) row.getCell(c).border = fullBorder();
}

function styleBody(ws: ExcelJS.Worksheet, from: number, to: number, cols: number, moneyCols: number[] = []) {
  for (let r = from; r <= to; r++) {
    const row = ws.getRow(r);
    if (r % 2 === 1) row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ALT } };
    for (let c = 1; c <= cols; c++) {
      const cell = row.getCell(c);
      cell.border = fullBorder();
      if (moneyCols.includes(c)) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { horizontal: 'right' };
      }
    }
  }
}

function titleBlock(ws: ExcelJS.Worksheet, title: string, subtitle: string, width: number) {
  ws.mergeCells(1, 1, 1, width);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { bold: true, size: 16, color: { argb: DARK } };
  ws.getRow(1).height = 26;
  ws.mergeCells(2, 1, 2, width);
  const s = ws.getCell(2, 1);
  s.value = subtitle;
  s.font = { size: 10, color: { argb: MUTED } };
  ws.getRow(2).height = 16;
}

function expenseTable(
  ws: ExcelJS.Worksheet,
  startRow: number,
  heading: string,
  list: Expense[],
  currency: string,
): number {
  ws.mergeCells(startRow, 1, startRow, 9);
  const h = ws.getCell(startRow, 1);
  h.value = heading;
  h.font = { bold: true, size: 12, color: { argb: DARK } };
  ws.getRow(startRow).height = 22;

  const head = startRow + 1;
  const headers = ['#', 'Title', 'Category', `Amount (${currency})`, 'Paid by', 'Split details', 'Date', 'Notes', 'Added by'];
  headers.forEach((v, i) => ws.getCell(head, i + 1).value = v);
  styleHeaderRow(ws.getRow(head), headers.length);
  ws.getRow(head).height = 20;

  list.forEach((e, i) => {
    const r = head + 1 + i;
    const vals: (string | number)[] = [
      i + 1,
      e.title,
      e.category,
      e.amountPaise / 100,
      e.paidByName,
      splitDetail(e, currency),
      expenseDateStr(e),
      e.notes || '',
      e.createdByName,
    ];
    vals.forEach((v, c) => (ws.getCell(r, c + 1).value = v));
  });

  const first = head + 1;
  const last = Math.max(first, head + list.length);
  if (list.length > 0) styleBody(ws, first, last, headers.length, [4]);
  ws.autoFilter = { from: { row: head, column: 1 }, to: { row: last, column: headers.length } };
  ws.views = [{ state: 'frozen', ySplit: head }];
  return last + 2;
}

export async function exportExpensesExcel(
  room: Room,
  expenses: Expense[],
  members: RoomMember[],
  settlements: Settlement[],
) {
  const list = expenses.filter((e) => !e.isDeleted);
  const group = list.filter((e) => e.expenseType === 'group');
  const personal = list.filter((e) => e.expenseType === 'individual');
  const groupTotal = group.reduce((a, e) => a + e.amountPaise, 0);
  const personalTotal = personal.reduce((a, e) => a + e.amountPaise, 0);
  const settledTotal = settlements.reduce((a, s) => a + s.amountPaise, 0);
  const balances = computeBalances(members, expenses, settlements);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Trip Splitter';
  wb.created = new Date();

  // ---- Summary ----
  const sum = wb.addWorksheet('Summary');
  sum.columns = [{ width: 26 }, { width: 22 }, { width: 22 }, { width: 22 }];
  titleBlock(
    sum,
    `Trip Report — ${room.name}`,
    `${room.destination}  ·  ${room.startDate} to ${room.endDate}  ·  ${room.currency}  ·  Exported ${format(new Date(), 'd MMM yyyy, h:mm a')}`,
    4,
  );
  let r = 4;
  const totals: [string, string | number][] = [
    ['Total group spending', groupTotal / 100],
    ['Total personal spending', personalTotal / 100],
    ['Number of expenses', list.length],
    ['Members', members.length],
    ['Total settled', settledTotal / 100],
  ];
  totals.forEach(([label, v], i) => {
    sum.getCell(r + i, 1).value = label;
    sum.getCell(r + i, 1).font = { bold: true };
    sum.getCell(r + i, 2).value = v;
    if (typeof v === 'number') {
      sum.getCell(r + i, 2).numFmt = '#,##0.00';
      sum.getCell(r + i, 2).alignment = { horizontal: 'right' };
    }
  });
  r += totals.length + 2;

  sum.mergeCells(r, 1, r, 4);
  sum.getCell(r, 1).value = 'Member balances';
  sum.getCell(r, 1).font = { bold: true, size: 12, color: { argb: DARK } };
  r += 1;
  const balHead = ['Member', `Paid (${room.currency})`, `Share owed (${room.currency})`, `Net (${room.currency})`];
  balHead.forEach((v, i) => (sum.getCell(r, i + 1).value = v));
  styleHeaderRow(sum.getRow(r), balHead.length);
  balances.forEach((b, i) => {
    const row = r + 1 + i;
    sum.getCell(row, 1).value = b.displayName;
    sum.getCell(row, 2).value = b.totalPaidPaise / 100;
    sum.getCell(row, 3).value = b.totalOwedPaise / 100;
    sum.getCell(row, 4).value = b.netPaise / 100;
  });
  styleBody(sum, r + 1, r + balances.length, balHead.length, [2, 3, 4]);
  r += balances.length + 2;

  sum.mergeCells(r, 1, r, 4);
  sum.getCell(r, 1).value = 'Who owes whom (suggested payments)';
  sum.getCell(r, 1).font = { bold: true, size: 12, color: { argb: DARK } };
  r += 1;
  const sugHead = ['Owes', 'Receives', `Amount (${room.currency})`];
  sugHead.forEach((v, i) => (sum.getCell(r, i + 1).value = v));
  styleHeaderRow(sum.getRow(r), sugHead.length);
  // Suggestion rows are filled by the caller sheet data via balances math on next lines:
  const sugs = suggestSettlements(balances);
  if (sugs.length === 0) {
    sum.getCell(r + 1, 1).value = 'All settled up — nothing owed.';
    sum.getCell(r + 1, 1).font = { italic: true, color: { argb: MUTED } };
  } else {
    sugs.forEach((s, i) => {
      sum.getCell(r + 1 + i, 1).value = s.fromName;
      sum.getCell(r + 1 + i, 2).value = s.toName;
      sum.getCell(r + 1 + i, 3).value = s.amountPaise / 100;
    });
    styleBody(sum, r + 1, r + sugs.length, sugHead.length, [3]);
  }

  // ---- Group expenses ----
  const ge = wb.addWorksheet('Group Expenses');
  ge.columns = [
    { width: 5 }, { width: 30 }, { width: 22 }, { width: 16 },
    { width: 18 }, { width: 52 }, { width: 13 }, { width: 30 }, { width: 18 },
  ];
  expenseTable(ge, 1, `Group expenses (${group.length})`, group, room.currency);

  // ---- Personal expenses ----
  const pe = wb.addWorksheet('Personal Expenses');
  pe.columns = [
    { width: 5 }, { width: 30 }, { width: 22 }, { width: 16 },
    { width: 18 }, { width: 30 }, { width: 13 }, { width: 30 }, { width: 18 },
  ];
  expenseTable(pe, 1, `Personal expenses — visible to owner only (${personal.length})`, personal, room.currency);

  // ---- Members ----
  const mm = wb.addWorksheet('Members');
  mm.columns = [{ width: 24 }, { width: 30 }, { width: 12 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }];
  titleBlock(mm, `Members — ${room.name}`, `${members.length} members`, 7);
  const mh = 4;
  const mHead = ['Name', 'Email', 'Role', `Paid (${room.currency})`, `Owed (${room.currency})`, `Personal (${room.currency})`, `Net (${room.currency})`];
  mHead.forEach((v, i) => (mm.getCell(mh, i + 1).value = v));
  styleHeaderRow(mm.getRow(mh), mHead.length);
  const byId = new Map(balances.map((b) => [b.uid, b]));
  members.forEach((m, i) => {
    const b = byId.get(m.uid);
    const row = mh + 1 + i;
    mm.getCell(row, 1).value = m.displayName;
    mm.getCell(row, 2).value = m.email;
    mm.getCell(row, 3).value = m.role;
    mm.getCell(row, 4).value = (b?.totalPaidPaise ?? 0) / 100;
    mm.getCell(row, 5).value = (b?.totalOwedPaise ?? 0) / 100;
    mm.getCell(row, 6).value = (b?.personalSpentPaise ?? 0) / 100;
    mm.getCell(row, 7).value = (b?.netPaise ?? 0) / 100;
  });
  styleBody(mm, mh + 1, mh + members.length, mHead.length, [4, 5, 6, 7]);

  // ---- Settlements ----
  const st = wb.addWorksheet('Settlements');
  st.columns = [{ width: 5 }, { width: 20 }, { width: 20 }, { width: 16 }, { width: 13 }, { width: 30 }];
  titleBlock(st, `Settlements — ${room.name}`, `${settlements.length} payments · ${formatMoneyExact(settledTotal, room.currency)} settled`, 6);
  const sh = 4;
  const sHead = ['#', 'Payer', 'Receiver', `Amount (${room.currency})`, 'Date', 'Notes'];
  sHead.forEach((v, i) => (st.getCell(sh, i + 1).value = v));
  styleHeaderRow(st.getRow(sh), sHead.length);
  settlements.forEach((s, i) => {
    const row = sh + 1 + i;
    st.getCell(row, 1).value = i + 1;
    st.getCell(row, 2).value = s.payerName;
    st.getCell(row, 3).value = s.receiverName;
    st.getCell(row, 4).value = s.amountPaise / 100;
    st.getCell(row, 5).value = s.paymentDateStr || '';
    st.getCell(row, 6).value = s.notes || '';
  });
  if (settlements.length > 0) styleBody(st, sh + 1, sh + settlements.length, sHead.length, [4]);

  const buf = await wb.xlsx.writeBuffer();
  download(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${room.name}-expenses.xlsx`,
  );
}

// ---------- PDF (jsPDF + autotable, styled) ----------

const tableHead = { fillColor: [15, 23, 42] as [number, number, number], textColor: 255, fontStyle: 'bold' as const };
const tableBody = {
  styles: { lineColor: [226, 232, 240] as [number, number, number], lineWidth: 0.1, fontSize: 9, cellPadding: 2.2 },
  alternateRowStyles: { fillColor: [248, 250, 252] as [number, number, number] },
};

export function exportTripPdf(
  room: Room,
  expenses: Expense[],
  members: RoomMember[],
  settlements: Settlement[],
  balances: { displayName: string; paid: number; owed: number; net: number }[],
  suggestions: SettlementSuggestion[],
) {
  const doc = new jsPDF();
  const pageW = doc.internal.pageSize.getWidth();

  const footer = () => {
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Generated by Trip Splitter', 14, doc.internal.pageSize.getHeight() - 10);
      doc.text(`Page ${i} of ${pages}`, pageW - 14, doc.internal.pageSize.getHeight() - 10, { align: 'right' });
    }
  };

  // Title band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(`Trip Report — ${room.name}`, 14, 15);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`${room.destination}  ·  ${room.startDate} to ${room.endDate}  ·  ${room.currency}`, 14, 23);
  doc.text(`Exported ${format(new Date(), 'd MMM yyyy, h:mm a')}  ·  ${members.length} members`, 14, 30);

  const list = expenses.filter((e) => !e.isDeleted);
  const group = list.filter((e) => e.expenseType === 'group');
  const personal = list.filter((e) => e.expenseType === 'individual');
  const groupTotal = group.reduce((a, e) => a + e.amountPaise, 0);
  const personalTotal = personal.reduce((a, e) => a + e.amountPaise, 0);

  let y = 46;
  const section = (title: string) => {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(title, 14, y);
    y += 4;
  };
  const afterTable = () => {
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
  };

  section('Trip summary');
  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value']],
    body: [
      ['Total group spending', formatMoneyExact(groupTotal, room.currency)],
      ['Total personal spending', formatMoneyExact(personalTotal, room.currency)],
      ['Expenses', `${list.length} (${group.length} group · ${personal.length} personal)`],
      ['Settlements recorded', `${settlements.length}`],
    ],
    headStyles: tableHead,
    ...tableBody,
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 60 } },
  });
  afterTable();

  section('Member balances');
  autoTable(doc, {
    startY: y,
    head: [['Member', `Paid (${room.currency})`, `Share owed (${room.currency})`, 'Net']],
    body: balances.map((b) => [
      b.displayName,
      formatMoneyExact(b.paid, room.currency),
      formatMoneyExact(b.owed, room.currency),
      `${b.net > 0 ? '+' : b.net < 0 ? '−' : ''}${formatMoneyExact(Math.abs(b.net), room.currency)}`,
    ]),
    headStyles: tableHead,
    ...tableBody,
    didParseCell: (d: unknown) => {
      const cell = d as { section: string; column: { index: number }; cell: { styles: Record<string, unknown> }; row: { raw: string[] } };
      if (cell.section === 'body' && cell.column.index === 3) {
        const raw = balances[(d as { row: { index: number } }).row.index]?.net ?? 0;
        cell.cell.styles.textColor = raw > 0 ? [5, 150, 105] : raw < 0 ? [225, 29, 72] : [100, 116, 139];
        cell.cell.styles.fontStyle = 'bold';
      }
    },
  });
  afterTable();

  section('Who owes whom');
  autoTable(doc, {
    startY: y,
    head: [['Owes', 'Receives', 'Amount']],
    body:
      suggestions.length === 0
        ? [['All settled up — nothing owed.', '', '']]
        : suggestions.map((s) => [s.fromName, s.toName, formatMoneyExact(s.amountPaise, room.currency)]),
    headStyles: tableHead,
    ...tableBody,
  });
  afterTable();

  section(`Group expenses (${group.length})`);
  autoTable(doc, {
    startY: y,
    head: [['Title', 'Category', 'Amount', 'Paid by', 'Date']],
    body: group.map((e) => [e.title, e.category, formatMoneyExact(e.amountPaise, room.currency), e.paidByName, expenseDateStr(e)]),
    headStyles: tableHead,
    ...tableBody,
  });
  afterTable();

  section(`Personal expenses (${personal.length})`);
  autoTable(doc, {
    startY: y,
    head: [['Title', 'Category', 'Amount', 'Owner', 'Date']],
    body:
      personal.length === 0
        ? [['No personal expenses.', '', '', '', '']]
        : personal.map((e) => [e.title, e.category, formatMoneyExact(e.amountPaise, room.currency), e.paidByName, expenseDateStr(e)]),
    headStyles: tableHead,
    ...tableBody,
  });
  afterTable();

  section(`Settlements (${settlements.length})`);
  autoTable(doc, {
    startY: y,
    head: [['Payer', 'Receiver', 'Amount', 'Date', 'Notes']],
    body:
      settlements.length === 0
        ? [['No payments recorded yet.', '', '', '', '']]
        : settlements.map((s) => [s.payerName, s.receiverName, formatMoneyExact(s.amountPaise, room.currency), s.paymentDateStr || '', s.notes || '']),
    headStyles: tableHead,
    ...tableBody,
  });

  footer();
  doc.save(`${room.name}-report.pdf`);
}
