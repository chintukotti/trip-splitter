import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis,
  LineChart, Line, CartesianGrid,
} from 'recharts';
import { useExpenses, useMembers, useRoom, useSettlements } from '../hooks/useFirestore';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { computeBalances, suggestSettlements, visibleExpenses } from '../utils/finance';
import { formatMoney } from '../utils/format';
import { categoryStyle } from '../utils/categories';
import { exportExpensesExcel, exportTripPdf } from '../utils/export';
import { Button, Card, SkeletonList } from '../components/ui';

const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9', '#a855f7', '#ec4899', '#14b8a6', '#64748b', '#f97316'];

export default function AnalyticsPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const { room } = useRoom(roomId);
  const { members } = useMembers(roomId);
  const { expenses, loading } = useExpenses(roomId);
  const { settlements } = useSettlements(roomId);
  const currency = room?.currency ?? 'INR';

  // Others' personal expenses are excluded from this viewer's analytics
  const visible = useMemo(() => visibleExpenses(expenses, user?.uid).filter((e) => !e.isDeleted), [expenses, user?.uid]);
  const balances = useMemo(() => computeBalances(members, expenses, settlements), [members, expenses, settlements]);

  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of visible) m.set(e.category, (m.get(e.category) ?? 0) + e.amountPaise);
    return [...m.entries()].map(([name, paise]) => ({ name, paise, value: paise / 100 })).sort((a, b) => b.paise - a.paise);
  }, [visible]);

  const byMember = useMemo(() => {
    const paid = new Map<string, number>();
    for (const e of visible) paid.set(e.paidBy, (paid.get(e.paidBy) ?? 0) + e.amountPaise);
    return members.map((m) => ({
      name: m.displayName.split(' ')[0],
      full: m.displayName,
      paise: paid.get(m.uid) ?? 0,
      value: (paid.get(m.uid) ?? 0) / 100,
    })).sort((a, b) => b.paise - a.paise);
  }, [visible, members]);

  const daily = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of visible) {
      const key = e.expenseDateStr || '—';
      m.set(key, (m.get(key) ?? 0) + e.amountPaise);
    }
    return [...m.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, paise]) => ({ date: date.slice(5) || date, paise, value: paise / 100 }));
  }, [visible]);

  const groupTotal = visible.filter((e) => e.expenseType === 'group').reduce((a, e) => a + e.amountPaise, 0);
  const personalTotal = visible.filter((e) => e.expenseType === 'individual').reduce((a, e) => a + e.amountPaise, 0);
  const top = [...visible].sort((a, b) => b.amountPaise - a.amountPaise).slice(0, 5);

  if (loading) return <SkeletonList />;
  if (!room) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-slate-500">Total {formatMoney(groupTotal + personalTotal, currency)}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="!px-3"
            onClick={() => {
              exportExpensesExcel(room, visible, members, settlements).catch(() => toast.error('Excel export failed'));
            }}
          >
            <Download size={15} /> Excel
          </Button>
          <Button
            variant="outline"
            className="!px-3"
            onClick={() => {
              try {
                exportTripPdf(
                  room,
                  visible,
                  members,
                  settlements,
                  balances.map((b) => ({ displayName: b.displayName, paid: b.totalPaidPaise, owed: b.totalOwedPaise, net: b.netPaise })),
                  suggestSettlements(balances),
                );
              } catch {
                toast.error('PDF export failed');
              }
            }}
          >
            <Download size={15} /> PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { l: 'Group', v: formatMoney(groupTotal, currency) },
          { l: 'Personal', v: formatMoney(personalTotal, currency) },
          { l: 'Top expense', v: top[0] ? formatMoney(top[0].amountPaise, currency) : '—' },
        ].map((s) => (
          <Card key={s.l} className="p-3 text-center"><p className="text-[15px] font-extrabold">{s.v}</p><p className="text-xs text-slate-500">{s.l}</p></Card>
        ))}
      </div>

      <Card className="p-4">
        <h2 className="mb-1 font-bold">Spending by category</h2>
        {byCategory.length === 0 ? <p className="text-sm text-slate-500">No data yet.</p> : (
          <>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCategory} dataKey="value" nameKey="name" outerRadius={80} labelLine={false}>
                    {byCategory.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => [`${currency} ${Number(v ?? 0).toFixed(2)}`, 'Spent'] as never} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 space-y-1.5">
              {byCategory.map((c, i) => (
                <li key={c.name} className="flex items-center gap-2 text-sm">
                  <span className="h-3 w-3 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="mr-1">{categoryStyle(c.name).icon}</span>
                  <span className="flex-1 truncate">{c.name}</span>
                  <b>{formatMoney(c.paise, currency)}</b>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-bold">Spending by member (paid)</h2>
        {byMember.every((m) => m.paise === 0) ? <p className="text-sm text-slate-500">No data yet.</p> : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byMember} layout="vertical" margin={{ left: 8, right: 16 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={70} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${currency} ${Number(v ?? 0).toFixed(2)}`, 'Paid'] as never} />
                <Bar dataKey="value" fill="#6366f1" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-bold">Daily trend</h2>
        {daily.length === 0 ? <p className="text-sm text-slate-500">No data yet.</p> : (
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily} margin={{ left: -12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${currency} ${Number(v ?? 0).toFixed(2)}`, 'Spent'] as never} />
                <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-bold">Highest expenses</h2>
        {top.length === 0 ? <p className="text-sm text-slate-500">No expenses yet.</p> : (
          <ol className="space-y-2">
            {top.map((e, i) => (
              <li key={e.id} className="flex items-center gap-3 text-sm">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-black dark:bg-slate-800">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate"><b>{e.title}</b> <span className="text-slate-400">· {e.paidByName}</span></span>
                <b>{formatMoney(e.amountPaise, currency)}</b>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
