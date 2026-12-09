import type { Expense, RoomMember, Settlement, MemberBalance, SettlementSuggestion } from '../types';

/** Convert a decimal amount string/number to integer paise. */
export function toPaise(amount: number | string): number {
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100);
}

export function fromPaise(paise: number): number {
  return paise / 100;
}

/**
 * Split totalPaise equally among n participants.
 * Remainder paise go to the first (remainder) participants so the sum is exact.
 */
export function splitEqual(totalPaise: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** Validate custom-amount shares sum exactly to total. */
export function validateCustomAmounts(totalPaise: number, shares: number[]): boolean {
  const sum = shares.reduce((a, b) => a + b, 0);
  return sum === totalPaise && shares.every((s) => s >= 0);
}

/** Convert percentage splits to paise shares that sum exactly to total. */
export function percentToShares(totalPaise: number, percents: number[]): number[] | null {
  const sum = percents.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 100) > 0.001) return null;
  const raw = percents.map((p) => (totalPaise * p) / 100);
  const floored = raw.map((r) => Math.floor(r));
  let remainder = totalPaise - floored.reduce((a, b) => a + b, 0);
  // Distribute remainder to largest fractional parts
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac)
    .map((x) => x.i);
  const out = [...floored];
  let k = 0;
  while (remainder > 0 && k < out.length * 2) {
    out[order[k % order.length]] += 1;
    remainder -= 1;
    k += 1;
  }
  return out;
}

export function computeBalances(
  members: RoomMember[],
  expenses: Expense[],
  settlements: Settlement[],
): MemberBalance[] {
  const map = new Map<string, MemberBalance>();
  for (const m of members) {
    map.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName,
      photoURL: m.photoURL,
      role: m.role,
      totalPaidPaise: 0,
      totalOwedPaise: 0,
      personalSpentPaise: 0,
      netPaise: 0,
      settlementPaidPaise: 0,
      settlementReceivedPaise: 0,
    });
  }

  for (const e of expenses) {
    if (e.isDeleted) continue;
    if (e.expenseType === 'individual') {
      const b = map.get(e.paidBy);
      if (b) b.personalSpentPaise += e.amountPaise;
      continue;
    }
    const payer = map.get(e.paidBy);
    if (payer) payer.totalPaidPaise += e.amountPaise;
    for (const p of e.participants) {
      const b = map.get(p.uid);
      if (b) b.totalOwedPaise += p.sharePaise;
    }
  }

  for (const s of settlements) {
    const payer = map.get(s.payerId);
    const receiver = map.get(s.receiverId);
    if (payer) payer.settlementPaidPaise += s.amountPaise;
    if (receiver) receiver.settlementReceivedPaise += s.amountPaise;
  }

  for (const b of map.values()) {
    // Net = paid - owed + settlementsPaid - settlementsReceived
    // Positive => others owe this member; negative => member owes others.
    b.netPaise = b.totalPaidPaise - b.totalOwedPaise + b.settlementPaidPaise - b.settlementReceivedPaise;
  }

  return [...map.values()].sort((a, b) => b.netPaise - a.netPaise);
}

/**
 * Greedy debt simplification: match biggest creditors with biggest debtors
 * to minimize number of transactions.
 */
export function suggestSettlements(balances: MemberBalance[]): SettlementSuggestion[] {
  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ ...b }))
    .sort((a, b) => b.netPaise - a.netPaise);
  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ ...b }))
    .sort((a, b) => a.netPaise - b.netPaise);

  const out: SettlementSuggestion[] = [];
  let i = 0;
  let j = 0;
  while (i < creditors.length && j < debtors.length) {
    const c = creditors[i];
    const d = debtors[j];
    const amount = Math.min(c.netPaise, -d.netPaise);
    if (amount <= 0) break;
    out.push({
      fromUid: d.uid,
      fromName: d.displayName,
      toUid: c.uid,
      toName: c.displayName,
      amountPaise: amount,
    });
    c.netPaise -= amount;
    d.netPaise += amount;
    if (c.netPaise === 0) i += 1;
    if (d.netPaise === 0) j += 1;
  }
  return out;
}

export function generateInviteCode(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const arr = new Uint32Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

/**
 * Personal (individual) expenses are private: only the person who paid /
 * logged them may see the entry. Group expenses stay visible to all members.
 */
export function isExpenseVisibleTo(e: Expense, uid?: string | null): boolean {
  if (e.expenseType !== 'individual') return true;
  if (!uid) return false;
  return e.paidBy === uid || e.createdBy === uid;
}

export function visibleExpenses(expenses: Expense[], uid?: string | null): Expense[] {
  return expenses.filter((e) => isExpenseVisibleTo(e, uid));
}
