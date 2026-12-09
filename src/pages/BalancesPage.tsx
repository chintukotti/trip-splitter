import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, ArrowRight, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses, useMembers, useRoom, useSettlements } from '../hooks/useFirestore';
import { computeBalances, suggestSettlements } from '../utils/finance';
import { formatDateStr, formatDateTime, formatMoney } from '../utils/format';
import { deleteSettlement } from '../services/tripService';
import { Avatar, Button, Card, ConfirmDialog, Modal, SkeletonList } from '../components/ui';
import SettlementForm from '../components/SettlementForm';
import type { Settlement } from '../types';

export default function BalancesPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const { room } = useRoom(roomId);
  const { members } = useMembers(roomId);
  const { expenses, loading } = useExpenses(roomId);
  const { settlements } = useSettlements(roomId);

  const [showSettle, setShowSettle] = useState(false);
  const [preset, setPreset] = useState<{ payerId: string; receiverId: string; amountMajor: string } | undefined>();
  const [deleting, setDeleting] = useState<Settlement | null>(null);

  const me = members.find((m) => m.uid === user?.uid);
  const isAdmin = me?.role === 'admin';
  const currency = room?.currency ?? 'INR';

  const balances = useMemo(() => computeBalances(members, expenses, settlements), [members, expenses, settlements]);
  const suggestions = useMemo(() => suggestSettlements(balances), [balances]);
  const settledTotal = settlements.reduce((a, s) => a + s.amountPaise, 0);

  const actor = { uid: user!.uid, displayName: me?.displayName || user!.displayName || 'Traveler' };

  if (loading) return <SkeletonList />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight">Balances & settlements</h1>
          <p className="text-sm text-slate-500">{formatMoney(settledTotal, currency)} settled so far</p>
        </div>
        <Button onClick={() => { setPreset(undefined); setShowSettle(true); }}><Plus size={16} /> Settle up</Button>
      </div>

      {/* Balances */}
      <Card className="p-4">
        <h2 className="mb-3 font-bold">Net balances</h2>
        <div className="space-y-2">
          {balances.map((b) => (
            <div key={b.uid} className="flex items-center gap-3">
              <Avatar name={b.displayName} photoURL={b.photoURL} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{b.displayName}{b.uid === user?.uid ? ' (you)' : ''}</span>
              <span className={`text-sm font-extrabold ${b.netPaise === 0 ? 'text-slate-400' : b.netPaise > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {b.netPaise === 0 ? 'Settled up' : b.netPaise > 0 ? `gets ${formatMoney(b.netPaise, currency)}` : `owes ${formatMoney(-b.netPaise, currency)}`}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Suggestions */}
      <Card className="p-4">
        <h2 className="mb-1 font-bold">Suggested payments</h2>
        <p className="mb-3 text-xs text-slate-500">Fewest transactions to clear all debts.</p>
        {suggestions.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing to settle — everyone is even! 🎉</p>
        ) : (
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <div key={i} className="flex items-center gap-2 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-800/70">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.fromName} <ArrowRight size={13} className="inline" /> {s.toName}</p>
                  <p className="font-extrabold text-brand-600">{formatMoney(s.amountPaise, currency)}</p>
                </div>
                <Button
                  variant="outline"
                  className="!min-h-0 px-3 py-1.5 text-xs"
                  onClick={() => {
                    setPreset({ payerId: s.fromUid, receiverId: s.toUid, amountMajor: (s.amountPaise / 100).toString() });
                    setShowSettle(true);
                  }}
                >
                  Record
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* History */}
      <Card className="p-4">
        <h2 className="mb-3 font-bold">Settlement history ({settlements.length})</h2>
        {settlements.length === 0 ? (
          <p className="text-sm text-slate-500">No payments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {settlements.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 text-sm dark:border-slate-800">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-lg dark:bg-emerald-950">💸</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{s.payerName} → {s.receiverName}</p>
                  <p className="text-xs text-slate-500">{formatDateStr(s.paymentDateStr)} · recorded {formatDateTime(s.createdAt)}{s.notes ? ` · ${s.notes}` : ''}</p>
                </div>
                <span className="font-extrabold text-emerald-600">{formatMoney(s.amountPaise, currency)}</span>
                {isAdmin && (
                  <button onClick={() => setDeleting(s)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete settlement"><Trash2 size={15} /></button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={showSettle} onClose={() => setShowSettle(false)} title="Record a payment">
        <SettlementForm roomId={roomId} members={members} actor={actor} preset={preset} onDone={() => setShowSettle(false)} />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete settlement?"
        message="This removes the payment record and balances will change accordingly."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteSettlement(roomId, deleting.id);
            toast.success('Settlement deleted');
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
