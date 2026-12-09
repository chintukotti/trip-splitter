import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses, useMembers, useRoom } from '../hooks/useFirestore';
import { softDeleteExpense } from '../services/tripService';
import { formatDateStr, formatDateTime, formatMoney } from '../utils/format';
import { visibleExpenses } from '../utils/finance';
import { categoryStyle } from '../utils/categories';
import { EXPENSE_CATEGORIES, type Expense } from '../types';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Input, Modal, Select, SkeletonList } from '../components/ui';
import ExpenseForm from '../components/ExpenseForm';

export default function ExpensesPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const { room } = useRoom(roomId);
  const { members } = useMembers(roomId);
  const { expenses, loading } = useExpenses(roomId);
  const [params, setParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [tab, setTab] = useState<'group' | 'individual'>('group');
  const [memberFilter, setMemberFilter] = useState('all');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');
  const [showAdd, setShowAdd] = useState(params.get('action') === 'add');
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const me = members.find((m) => m.uid === user?.uid);
  const isAdmin = me?.role === 'admin';
  const currency = room?.currency ?? 'INR';

  // Custom categories users typed under "Other"
  const customCats = useMemo(() => {
    const known = new Set<string>(EXPENSE_CATEGORIES as unknown as string[]);
    const extra = new Set<string>();
    for (const e of expenses) {
      if (e.category && !known.has(e.category)) extra.add(e.category);
    }
    return [...extra].sort();
  }, [expenses]);

  const filtered = useMemo(() => {
    // Personal expenses of other members are hidden from this viewer.
    // This tab shows group expenses by default; Personal shows only your own.
    let list = visibleExpenses(expenses, user?.uid).filter((e) => !e.isDeleted && e.expenseType === tab);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((e) => e.title.toLowerCase().includes(q) || e.notes?.toLowerCase().includes(q) || e.paidByName.toLowerCase().includes(q));
    }
    if (catFilter !== 'all') list = list.filter((e) => e.category === catFilter);
    if (memberFilter !== 'all') list = list.filter((e) => e.paidBy === memberFilter || e.participants.some((p) => p.uid === memberFilter));
    const by: Record<string, (a: Expense, b: Expense) => number> = {
      newest: (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0),
      oldest: (a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0),
      highest: (a, b) => b.amountPaise - a.amountPaise,
      lowest: (a, b) => a.amountPaise - b.amountPaise,
    };
    return [...list].sort(by[sort]);
  }, [expenses, user?.uid, tab, query, catFilter, memberFilter, sort]);

  const total = filtered.reduce((a, e) => a + e.amountPaise, 0);
  const actor = { uid: user!.uid, displayName: me?.displayName || user!.displayName || 'Traveler' };

  const canModify = (e: Expense) => isAdmin || e.createdBy === user?.uid;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight">Expenses</h1>
          <p className="text-sm text-slate-500">{filtered.length} shown · {formatMoney(total, currency)} total</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowAdd(true); }}><Plus size={16} /> Add</Button>
      </div>

      {/* Group / Personal tabs */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/[0.04] p-1.5">
        {(['group', 'individual'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl py-2.5 text-sm font-bold transition ${
              tab === t ? 'bg-white text-slate-900 shadow-card' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {t === 'group' ? 'Group' : 'Personal'}
          </button>
        ))}
      </div>

      {/* Search + filters */}
      <Card className="space-y-3 p-3.5">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input placeholder="Search title, notes, payer…" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            {customCats.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={memberFilter} onChange={(e) => setMemberFilter(e.target.value)}>
            <option value="all">All members</option>
            {members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option>
            <option value="lowest">Lowest amount</option>
          </Select>
        </div>
      </Card>

      {loading ? <SkeletonList /> : filtered.length === 0 ? (
        <Card><EmptyState icon="🧾" title="No expenses match" subtitle="Try clearing filters, or add a new expense." action={<Button onClick={() => setShowAdd(true)}><Plus size={16} /> Add expense</Button>} /></Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((e) => {
            const st = categoryStyle(e.category);
            return (
              <Card key={e.id} className="p-3.5">
                <div className="flex items-start gap-3">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${st.bg}`}>{st.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-[15px] font-bold">{e.title}</p>
                      <p className="shrink-0 text-[15px] font-extrabold">{formatMoney(e.amountPaise, currency)}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${st.bg} ${st.text}`}>{e.category}</span>
                      <span className="mr-1.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{e.expenseType === 'individual' ? 'personal' : e.splitType.replace('_', ' ')}</span>
                      {formatDateStr(e.expenseDateStr)} · {e.paidByName} paid
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Split: {e.participants.map((p) => `${p.displayName.split(' ')[0]} ${formatMoney(p.sharePaise, currency)}`).join(' · ')}
                    </p>
                    {e.notes && <p className="mt-1 truncate text-xs italic text-slate-400">“{e.notes}”</p>}
                    <div className="mt-2 flex items-center gap-2">
                      <span className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Avatar name={e.createdByName} size="sm" /> {e.createdByName} · {formatDateTime(e.createdAt)}
                      </span>
                      {canModify(e) && (
                        <span className="ml-auto flex gap-1">
                          <button onClick={() => setEditing(e)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit"><Pencil size={15} /></button>
                          <button onClick={() => setDeleting(e)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950" title="Delete"><Trash2 size={15} /></button>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setParams({}); }} title="Add expense" wide>
        <ExpenseForm roomId={roomId} members={members} actor={actor} onDone={() => { setShowAdd(false); setParams({}); }} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit expense" wide>
        {editing && <ExpenseForm roomId={roomId} members={members} actor={actor} editing={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title="Delete expense?"
        message={`“${deleting?.title}” will be soft-deleted (kept in history as deleted) so balances stay auditable. Continue?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await softDeleteExpense(roomId, deleting, actor);
            toast.success('Expense deleted');
          } catch {
            toast.error('Could not delete');
          } finally {
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
