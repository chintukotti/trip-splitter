import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import type { Expense, RoomMember } from '../types';
import { EXPENSE_CATEGORIES } from '../types';
import { addExpense, updateExpense, type ExpenseFormInput } from '../services/tripService';
import { Button, Field, Input, Select, TextArea } from './ui';
import { todayStr } from '../utils/format';

const KNOWN_CATEGORIES = new Set<string>(EXPENSE_CATEGORIES as unknown as string[]);

const SPLIT_LABELS: Record<string, string> = {
  equal: 'Split equally',
  custom_amount: 'Custom amounts',
  custom_percent: 'Custom percentages',
};

export default function ExpenseForm({
  roomId,
  members,
  actor,
  editing,
  initialType,
  onDone,
}: {
  roomId: string;
  members: RoomMember[];
  actor: { uid: string; displayName: string };
  editing?: Expense | null;
  initialType?: 'individual' | 'group';
  onDone: () => void;
}) {
  const [expenseType, setExpenseType] = useState<'individual' | 'group'>(editing?.expenseType ?? initialType ?? 'group');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [category, setCategory] = useState(
    editing && !KNOWN_CATEGORIES.has(editing.category) ? 'Other' : (editing?.category ?? 'Food & Restaurants'),
  );
  const [customCategory, setCustomCategory] = useState(
    editing && !KNOWN_CATEGORIES.has(editing.category) ? editing.category : '',
  );
  const [amountMajor, setAmountMajor] = useState(editing ? (editing.amountPaise / 100).toString() : '');
  const [paidBy, setPaidBy] = useState(editing?.paidBy ?? actor.uid);
  const [splitType, setSplitType] = useState<'equal' | 'custom_amount' | 'custom_percent'>(
    editing?.splitType === 'custom_amount' || editing?.splitType === 'custom_percent' ? editing.splitType : 'equal',
  );
  const [participantIds, setParticipantIds] = useState<string[]>(
    editing?.participants.map((p) => p.uid) ?? members.map((m) => m.uid),
  );
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    editing?.participants.forEach((p) => {
      o[p.uid] = (p.sharePaise / 100).toString();
    });
    return o;
  });
  const [customPercents, setCustomPercents] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    editing?.participants.forEach((p) => {
      if (p.sharePercent != null) o[p.uid] = String(p.sharePercent);
    });
    return o;
  });
  const [date, setDate] = useState(editing?.expenseDateStr ?? todayStr());
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const membersById = useMemo(() => new Map(members.map((m) => [m.uid, m])), [members]);

  const toggleParticipant = (uid: string) => {
    setParticipantIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  const submit = async () => {
    const finalCategory =
      category === 'Other' && customCategory.trim() ? customCategory.trim().slice(0, 30) : category;
    const input: ExpenseFormInput = {
      title,
      category: finalCategory,
      amountMajor,
      expenseType,
      splitType: splitType as ExpenseFormInput['splitType'],
      paidBy: expenseType === 'individual' ? paidBy : paidBy,
      participantIds: expenseType === 'individual' ? [paidBy] : participantIds,
      customAmountsMajor: customAmounts,
      customPercents,
      expenseDateStr: date,
      notes,
    };
    if (expenseType === 'group' && participantIds.length === 0) {
      toast.error('Select at least one participant.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateExpense(roomId, editing.id, input, members, actor);
        toast.success('Expense updated');
      } else {
        await addExpense(roomId, input, members, actor);
        toast.success('Expense added');
      }
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save expense');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Type toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800">
        {(['group', 'individual'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setExpenseType(t)}
            className={`rounded-xl py-2.5 text-sm font-bold transition ${
              expenseType === t ? 'bg-white shadow-card dark:bg-slate-900' : 'text-slate-500'
            }`}
          >
            {t === 'group' ? 'Group' : 'Personal'}
          </button>
        ))}
      </div>

      <Field label="Title">
        <Input placeholder={expenseType === 'individual' ? 'e.g. Personal snacks' : 'e.g. Dinner at restaurant'} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount">
          <Input inputMode="decimal" placeholder="0.00" value={amountMajor} onChange={(e) => setAmountMajor(e.target.value)} />
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          {category === 'Other' && (
            <div className="mt-2">
              <Input
                placeholder="Name this category…"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                maxLength={30}
              />
            </div>
          )}
        </div>
        <Field label="Paid by">
          <Select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>{m.displayName}{m.uid === actor.uid ? ' (you)' : ''}</option>
            ))}
          </Select>
        </Field>
      </div>

      {expenseType === 'group' && (
        <>
          <Field label="Split method">
            <Select value={splitType} onChange={(e) => setSplitType(e.target.value as typeof splitType)}>
              {Object.entries(SPLIT_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </Select>
          </Field>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-slate-700 dark:text-slate-300">
              Participants ({participantIds.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const on = participantIds.includes(m.uid);
                return (
                  <button
                    key={m.uid}
                    onClick={() => toggleParticipant(m.uid)}
                    className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ring-1 transition ${
                      on
                        ? 'bg-brand-600 text-white ring-brand-600'
                        : 'bg-white text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                    }`}
                  >
                    {on ? '✓ ' : ''}{m.displayName}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <button className="text-xs font-semibold text-brand-600" onClick={() => setParticipantIds(members.map((m) => m.uid))}>Select all</button>
              <button className="text-xs font-semibold text-slate-500" onClick={() => setParticipantIds([])}>Clear</button>
            </div>
          </div>

          {splitType === 'custom_amount' && (
            <div className="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs font-semibold text-slate-500">Enter exact amount per member (must sum to total)</p>
              {participantIds.map((uid) => (
                <div key={uid} className="flex items-center gap-2">
                  <span className="w-28 truncate text-sm">{membersById.get(uid)?.displayName}</span>
                  <Input
                    inputMode="decimal"
                    placeholder="0.00"
                    value={customAmounts[uid] || ''}
                    onChange={(e) => setCustomAmounts((p) => ({ ...p, [uid]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          )}

          {splitType === 'custom_percent' && (
            <div className="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-xs font-semibold text-slate-500">Enter % per member (must sum to 100%)</p>
              {participantIds.map((uid) => (
                <div key={uid} className="flex items-center gap-2">
                  <span className="w-28 truncate text-sm">{membersById.get(uid)?.displayName}</span>
                  <Input
                    inputMode="decimal"
                    placeholder="0"
                    value={customPercents[uid] || ''}
                    onChange={(e) => setCustomPercents((p) => ({ ...p, [uid]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <Field label="Notes (optional)">
        <TextArea placeholder="Any details…" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={300} />
      </Field>

      <Button className="w-full" onClick={submit} disabled={saving}>
        {saving ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}
      </Button>
    </div>
  );
}
