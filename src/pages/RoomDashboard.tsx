import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { doc, updateDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';
import {
  MapPin, CalendarDays, UserPlus, Plus, Receipt, Scale, Settings, Archive, LogOut, Pencil,
  Wallet, Users, ListChecks,
} from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { useExpenses, useMembers, useRoom, useSettlements } from '../hooks/useFirestore';
import { computeBalances, suggestSettlements, visibleExpenses } from '../utils/finance';
import { formatDateStr, formatMoney, inviteLink } from '../utils/format';
import { categoryStyle } from '../utils/categories';
import { leaveRoom } from '../services/tripService';
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Modal, SkeletonList, Field, Input, Select, TextArea } from '../components/ui';
import ExpenseForm from '../components/ExpenseForm';
import SettlementForm from '../components/SettlementForm';
import InviteModal from '../components/InviteModal';
import CoverImage from '../components/CoverImage';
import { normalizeImageUrl } from '../utils/cover';

export default function RoomDashboard() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { room, loading: roomLoading } = useRoom(roomId);
  const { members } = useMembers(roomId);
  const { expenses, loading: expLoading } = useExpenses(roomId);
  const { settlements } = useSettlements(roomId);

  const [showExpense, setShowExpense] = useState<null | 'group' | 'individual'>(null);
  const [showSettle, setShowSettle] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const me = members.find((m) => m.uid === user?.uid);
  const isAdmin = me?.role === 'admin';

  const balances = useMemo(() => computeBalances(members, expenses, settlements), [members, expenses, settlements]);
  const suggestions = useMemo(() => suggestSettlements(balances), [balances]);
  const myBalance = balances.find((b) => b.uid === user?.uid);

  const stats = useMemo(() => {
    // Personal expenses of other members are hidden from this viewer
    const visible = visibleExpenses(expenses, user?.uid).filter((e) => !e.isDeleted);
    const group = visible.filter((e) => e.expenseType === 'group');
    const personal = visible.filter((e) => e.expenseType === 'individual');
    return {
      groupTotal: group.reduce((a, e) => a + e.amountPaise, 0),
      personalTotal: personal.reduce((a, e) => a + e.amountPaise, 0),
      count: visible.length,
      recent: visible.slice(0, 5),
    };
  }, [expenses, user?.uid]);

  if (roomLoading) return <SkeletonList />;
  if (!room) return <Card className="p-6"><EmptyState icon="🔍" title="Trip not found" subtitle="It may have been deleted, or you don't have access." action={<Link to="/trips"><Button>Back to trips</Button></Link>} /></Card>;

  if (user && !room.memberIds.includes(user.uid)) {
    return (
      <Card className="p-6 text-center">
        <EmptyState icon="🔒" title="You're not a member of this trip" subtitle="Ask the admin for an invite link, or join with the code." action={<Link to={`/join/${room.inviteCode}`}><Button>Join with code {room.inviteCode}</Button></Link>} />
      </Card>
    );
  }

  const actor = { uid: user!.uid, displayName: me?.displayName || user!.displayName || 'Traveler' };

  return (
    <div className="space-y-4">
      {/* Header card */}
      <Card className="overflow-hidden">
        <div className="relative">
          <CoverImage src={room.coverImage} seed={room.id} alt={room.name} className="h-52 w-full sm:h-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
          <span className={`absolute right-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-bold text-white ring-1 ring-white/25 backdrop-blur-md ${room.status === 'active' ? 'bg-emerald-500/30' : 'bg-slate-950/40'}`}>
            {room.status}
          </span>
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
            <h1 className="font-display text-[26px] font-bold leading-tight tracking-tight text-white sm:text-3xl">{room.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-white/75">
              <span className="flex items-center gap-1"><MapPin size={13} /> {room.destination}</span>
              <span className="flex items-center gap-1"><CalendarDays size={13} /> {formatDateStr(room.startDate)} – {formatDateStr(room.endDate)}</span>
            </p>
          </div>
        </div>
        <div className="p-4 sm:p-5">

          {/* Balance banner */}
          {myBalance && (
            <div className={`tnum mt-3 rounded-2xl px-4 py-3 text-sm font-semibold ring-1 ${myBalance.netPaise === 0 ? 'bg-slate-900/[0.03] text-slate-600 ring-slate-900/10 dark:bg-white/5 dark:text-slate-300 dark:ring-white/10' : myBalance.netPaise > 0 ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-600/20 dark:text-emerald-300' : 'bg-rose-500/10 text-rose-700 ring-rose-600/20 dark:text-rose-300'}`}>
              {myBalance.netPaise === 0
                ? '🎉 You are all settled up!'
                : myBalance.netPaise > 0
                  ? `💰 You should receive ${formatMoney(myBalance.netPaise, room.currency)}`
                  : `💸 You owe ${formatMoney(-myBalance.netPaise, room.currency)}`}
            </div>
          )}

          {/* Quick actions */}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
            <button onClick={() => setShowExpense('group')} className="flex flex-col items-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-xs font-semibold text-white transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"><Plus size={18} strokeWidth={2.2} /> Group expense</button>
            <button onClick={() => setShowExpense('individual')} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-900/[0.06] bg-white py-3.5 text-xs font-semibold transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><Receipt size={18} strokeWidth={2} /> Personal</button>
            <button onClick={() => setShowSettle(true)} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-900/[0.06] bg-white py-3.5 text-xs font-semibold transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><Scale size={18} strokeWidth={2} /> Settle up</button>
            <button onClick={() => setShowInvite(true)} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-900/[0.06] bg-white py-3.5 text-xs font-semibold transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><UserPlus size={18} strokeWidth={2} /> Invite</button>
            <Link to={`/rooms/${roomId}/balances`} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-900/[0.06] bg-white py-3.5 text-xs font-semibold transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><Scale size={18} strokeWidth={2} /> Balances</Link>
            {isAdmin ? (
              <button onClick={() => setShowSettings(true)} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-900/[0.06] bg-white py-3.5 text-xs font-semibold transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><Settings size={18} strokeWidth={2} /> Manage</button>
            ) : (
              <button onClick={() => setConfirmLeave(true)} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-900/[0.06] bg-white py-3.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><LogOut size={18} strokeWidth={2} /> Leave</button>
            )}
          </div>
        </div>
      </Card>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Group spending', value: formatMoney(stats.groupTotal, room.currency), icon: Wallet, tint: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300' },
          { label: 'Personal spending', value: formatMoney(stats.personalTotal, room.currency), icon: Receipt, tint: 'bg-amber-500/10 text-amber-600 dark:text-amber-300' },
          { label: 'Members', value: String(members.length), icon: Users, tint: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' },
          { label: 'Expenses', value: String(stats.count), icon: ListChecks, tint: 'bg-sky-500/10 text-sky-600 dark:text-sky-300' },
        ].map((s) => (
          <Card key={s.label} className="p-3.5">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${s.tint}`}>
              <s.icon size={17} strokeWidth={2.1} />
            </span>
            <p className="tnum mt-2.5 text-[15px] font-bold">{s.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{s.label}</p>
          </Card>
        ))}
      </div>

      {/* Who owes whom */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">Who owes whom</h2>
          <Link to={`/rooms/${roomId}/balances`} className="text-[13px] font-bold text-brand-600">View all →</Link>
        </div>
        {suggestions.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">All settled up. 🎉</p>
        ) : (
          <div className="space-y-2">
            {suggestions.slice(0, 4).map((s, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-slate-800/70">
                <Avatar name={s.fromName} size="sm" />
                <span className="min-w-0 flex-1 truncate"><b>{s.fromName}</b> owes <b>{s.toName}</b></span>
                <span className="font-extrabold text-rose-600">{formatMoney(s.amountPaise, room.currency)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Recent expenses */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-bold">Recent expenses</h2>
          <Link to={`/rooms/${roomId}/expenses`} className="text-[13px] font-bold text-brand-600">View all →</Link>
        </div>
        {expLoading ? <SkeletonList /> : stats.recent.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">No expenses yet — add the first one! ➕</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.recent.map((e) => {
              const st = categoryStyle(e.category);
              return (
                <div key={e.id} className="flex items-center gap-3 py-2.5">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${st.bg}`}>{st.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{e.title}</p>
                    <p className="truncate text-xs text-slate-500">{e.paidByName} paid · {e.expenseType === 'individual' ? 'personal' : `${e.participants.length} people`}</p>
                  </div>
                  <span className="text-sm font-extrabold">{formatMoney(e.amountPaise, room.currency)}</span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Members preview */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Members ({members.length})</h2>
          <Link to={`/rooms/${roomId}/members`} className="text-[13px] font-bold text-brand-600">View all →</Link>
        </div>
        <div className="flex flex-wrap gap-3">
          {members.slice(0, 8).map((m) => (
            <div key={m.uid} className="flex flex-col items-center gap-1">
              <Avatar name={m.displayName} photoURL={m.photoURL} />
              <span className="max-w-[64px] truncate text-[11px] font-semibold">{m.displayName.split(' ')[0]}{m.role === 'admin' ? ' 👑' : ''}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Modals */}
      <Modal open={showExpense !== null} onClose={() => setShowExpense(null)} title={showExpense === 'individual' ? 'Add personal expense' : 'Add group expense'} wide>
        <ExpenseForm roomId={roomId} members={members} actor={actor} initialType={showExpense ?? 'group'} onDone={() => setShowExpense(null)} />
      </Modal>
      <Modal open={showSettle} onClose={() => setShowSettle(false)} title="Record a payment">
        <SettlementForm roomId={roomId} members={members} actor={actor} onDone={() => setShowSettle(false)} />
      </Modal>
      <InviteModal open={showInvite} onClose={() => setShowInvite(false)} inviteCode={room.inviteCode} roomName={room.name} />

      {isAdmin && (
        <RoomSettingsModal
          open={showSettings}
          onClose={() => setShowSettings(false)}
          roomId={roomId}
          room={room}
          members={members}
          actor={actor}
          onLeave={() => setConfirmLeave(true)}
        />
      )}

      <ConfirmDialog
        open={confirmLeave}
        title="Leave this trip?"
        message="You'll lose access to its expenses unless someone re-invites you. Settled history stays for the group."
        confirmLabel="Leave trip"
        danger
        onCancel={() => setConfirmLeave(false)}
        onConfirm={async () => {
          try {
            const admins = members.filter((m) => m.role === 'admin').length;
            await leaveRoom(roomId, { uid: user!.uid, displayName: actor.displayName }, isAdmin, members.length, admins);
            toast.success('You left the trip');
            navigate('/trips', { replace: true });
          } catch (e) {
            toast.error(e instanceof Error ? e.message : 'Could not leave');
          }
        }}
      />
    </div>
  );
}

function RoomSettingsModal({ open, onClose, roomId, room, members, actor, onLeave }: {
  open: boolean; onClose: () => void; roomId: string; room: { name: string; destination: string; startDate: string; endDate: string; description?: string; currency: string; coverImage?: string; inviteCode: string; status: string };
  members: { uid: string; displayName: string }[]; actor: { uid: string; displayName: string }; onLeave: () => void;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(room.name);
  const [destination, setDestination] = useState(room.destination);
  const [description, setDescription] = useState(room.description || '');
  const [coverImage, setCoverImage] = useState(room.coverImage || '');
  const [status, setStatus] = useState(room.status);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const cleanCover = normalizeImageUrl(coverImage);
    if (coverImage.trim() && !cleanCover) {
      toast.error('That cover URL is not a direct image link. Use "Copy image address" or clear the field.');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'rooms', roomId), { name: name.trim(), destination: destination.trim(), description: description.trim(), coverImage: cleanCover, status, updatedAt: serverTimestamp() });
      await addDoc(collection(db, 'rooms', roomId, 'activity'), { roomId, type: 'room_updated', message: `${actor.displayName} updated trip settings`, actorId: actor.uid, actorName: actor.displayName, createdAt: serverTimestamp() });
      toast.success('Trip updated');
      onClose();
    } catch (e) {
      toast.error('Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const arr = new Uint32Array(8);
    crypto.getRandomValues(arr);
    const code = Array.from(arr, (n) => chars[n % chars.length]).join('');
    await updateDoc(doc(db, 'rooms', roomId), { inviteCode: code, updatedAt: serverTimestamp() });
    toast.success('New invitation code generated');
  };

  const archive = async () => {
    await updateDoc(doc(db, 'rooms', roomId), { status: room.status === 'archived' ? 'active' : 'archived', updatedAt: serverTimestamp() });
    toast.success(room.status === 'archived' ? 'Trip reactivated' : 'Trip archived');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Manage trip" wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Trip name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Destination"><Input value={destination} onChange={(e) => setDestination(e.target.value)} /></Field>
        </div>
        <Field label="Description"><TextArea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Field label="Cover image URL" hint='Direct link only — right-click image → "Copy image address".'><Input value={coverImage} onChange={(e) => setCoverImage(e.target.value)} inputMode="url" /></Field>
            {coverImage.trim() && !normalizeImageUrl(coverImage) && (
              <p className="mt-1 text-xs font-semibold text-amber-600">⚠️ This URL won't load as an image.</p>
            )}
          </div>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <p className="font-bold">Invitation</p>
          <p className="mt-1 break-all text-slate-500">{inviteLink(room.inviteCode)}</p>
          <button onClick={regenerate} className="mt-2 text-[13px] font-bold text-brand-600">↻ Generate new code (old links stop working)</button>
        </div>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
          <Button variant="outline" onClick={archive}><Archive size={16} /> {room.status === 'archived' ? 'Reactivate' : 'Archive'}</Button>
        </div>
        <div className="flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button variant="ghost" onClick={onLeave} className="text-rose-600"><LogOut size={16} /> Leave trip</Button>
          <Link to={`/rooms/${roomId}/members`} className="ml-auto flex items-center gap-1 text-sm font-bold text-brand-600"><Pencil size={14} /> Manage members</Link>
        </div>
      </div>
    </Modal>
  );
}
