import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Crown, UserMinus } from 'lucide-react';
import { doc, updateDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses, useMembers, useRoom, useSettlements } from '../hooks/useFirestore';
import { computeBalances, isExpenseVisibleTo } from '../utils/finance';
import { formatDateTime, formatMoney } from '../utils/format';
import { removeMember } from '../services/tripService';
import { Avatar, Button, Card, ConfirmDialog, SkeletonList } from '../components/ui';
import type { RoomMember } from '../types';

export default function MembersPage() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const { room } = useRoom(roomId);
  const { members, loading } = useMembers(roomId);
  const { expenses } = useExpenses(roomId);
  const { settlements } = useSettlements(roomId);
  const [selected, setSelected] = useState<RoomMember | null>(null);
  const [removing, setRemoving] = useState<RoomMember | null>(null);

  const me = members.find((m) => m.uid === user?.uid);
  const isAdmin = me?.role === 'admin';
  const currency = room?.currency ?? 'INR';

  const balances = useMemo(() => computeBalances(members, expenses, settlements), [members, expenses, settlements]);
  const balanceById = useMemo(() => new Map(balances.map((b) => [b.uid, b])), [balances]);

  const memberExpenses = useMemo(() => {
    if (!selected) return [];
    // Others' personal expenses stay private even in member history
    return expenses.filter((e) => !e.isDeleted && isExpenseVisibleTo(e, user?.uid) && (e.paidBy === selected.uid || e.participants.some((p) => p.uid === selected.uid))).slice(0, 20);
  }, [selected, expenses, user?.uid]);

  const promote = async (m: RoomMember) => {
    try {
      await updateDoc(doc(db, 'rooms', roomId, 'members', m.uid), { role: 'admin' });
      await addDoc(collection(db, 'rooms', roomId, 'activity'), {
        roomId, type: 'room_updated', message: `${m.displayName} was promoted to admin`,
        actorId: user!.uid, actorName: me?.displayName || 'Admin', createdAt: serverTimestamp(),
      });
      toast.success(`${m.displayName} is now an admin`);
    } catch {
      toast.error('Could not update role');
    }
  };

  if (loading) return <SkeletonList />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold tracking-tight">Members ({members.length})</h1>
        <p className="text-sm text-slate-500">Balances update live as expenses are added.</p>
      </div>

      <div className="space-y-2.5">
        {members.map((m) => {
          const b = balanceById.get(m.uid);
          return (
            <Card key={m.uid} className="p-3.5">
              <button className="flex w-full items-center gap-3 text-left" onClick={() => setSelected(selected?.uid === m.uid ? null : m)}>
                <Avatar name={m.displayName} photoURL={m.photoURL} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[15px] font-bold">
                    <span className="truncate">{m.displayName}{m.uid === user?.uid ? ' (you)' : ''}</span>
                    {m.role === 'admin' ? (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300"><Crown size={10} /> ADMIN</span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800">MEMBER</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">Joined {formatDateTime(m.joinedAt)} · Paid {formatMoney(b?.totalPaidPaise ?? 0, currency)}</p>
                </div>
                <span className={`shrink-0 text-sm font-extrabold ${(b?.netPaise ?? 0) === 0 ? 'text-slate-400' : (b?.netPaise ?? 0) > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {(b?.netPaise ?? 0) === 0 ? 'Settled' : (b?.netPaise ?? 0) > 0 ? `+${formatMoney(b!.netPaise, currency)}` : `-${formatMoney(-b!.netPaise, currency)}`}
                </span>
              </button>

              {selected?.uid === m.uid && (
                <div className="mt-3 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="font-extrabold">{formatMoney(b?.totalPaidPaise ?? 0, currency)}</p><p className="text-[11px] text-slate-500">Paid</p></div>
                    <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="font-extrabold">{formatMoney(b?.totalOwedPaise ?? 0, currency)}</p><p className="text-[11px] text-slate-500">Share</p></div>
                    <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/60"><p className="font-extrabold">{formatMoney(b?.personalSpentPaise ?? 0, currency)}</p><p className="text-[11px] text-slate-500">Personal</p></div>
                  </div>
                  {memberExpenses.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {memberExpenses.map((e) => (
                        <li key={e.id} className="flex justify-between text-[13px] text-slate-600 dark:text-slate-300">
                          <span className="truncate">{e.title} <span className="text-slate-400">· {e.paidBy === m.uid ? 'paid' : 'shared'}</span></span>
                          <span className="font-bold">{formatMoney(e.amountPaise, currency)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {isAdmin && m.uid !== user?.uid && (
                    <div className="mt-3 flex gap-2">
                      {m.role !== 'admin' && (
                        <Button variant="outline" className="flex-1" onClick={() => promote(m)}><Crown size={14} /> Make admin</Button>
                      )}
                      <Button variant="ghost" className="flex-1 text-rose-600" onClick={() => setRemoving(m)}><UserMinus size={14} /> Remove</Button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <ConfirmDialog
        open={!!removing}
        title="Remove member?"
        message={`${removing?.displayName} will lose access to this trip. Their past expenses stay in history. Continue?`}
        confirmLabel="Remove"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            await removeMember(roomId, removing, me?.displayName || 'Admin', user!.uid);
            toast.success('Member removed');
          } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Could not remove member');
          } finally {
            setRemoving(null);
          }
        }}
      />
    </div>
  );
}
