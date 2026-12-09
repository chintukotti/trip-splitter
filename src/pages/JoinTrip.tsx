import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Ticket } from 'lucide-react';
import { joinRoomByCode } from '../services/tripService';
import { useAuth } from '../contexts/AuthContext';
import { Button, Card, Field, Input } from '../components/ui';

export default function JoinTrip() {
  const { code: paramCode } = useParams();
  const [code, setCode] = useState(paramCode ?? '');
  // Keep the input in sync when navigating between invite links
  // (React reuses this component instead of remounting it).
  useEffect(() => {
    if (paramCode) setCode(paramCode);
  }, [paramCode]);
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!code.trim()) {
      toast.error('Enter the invitation code.');
      return;
    }
    if (!user) {
      // Preserve invitation across auth
      sessionStorage.setItem('ts-pending-invite', code.trim());
      navigate(`/login?next=${encodeURIComponent(`/join/${code.trim()}`)}`);
      toast('Log in first — we saved your invite 🔖');
      return;
    }
    setBusy(true);
    try {
      const roomId = await joinRoomByCode(code.trim(), {
        uid: user.uid,
        displayName: user.displayName || user.email?.split('@')[0] || 'Traveler',
        email: user.email || '',
        photoURL: user.photoURL,
      });
      sessionStorage.removeItem('ts-pending-invite');
      toast.success('You joined the trip! 🎉');
      navigate(`/rooms/${roomId}`, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not join trip');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center px-5 py-10">
      <Card className="p-6 text-center sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
          <Ticket size={24} />
        </div>
        <h1 className="font-display text-[26px] font-bold tracking-tight">Join a trip</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Paste the invitation code or open your invite link.</p>
        <form onSubmit={submit} className="mt-6 space-y-4 text-left">
          <Field label="Invitation code">
            <Input
              placeholder="e.g. Kx7Qp2mZ"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="tnum text-center text-lg font-bold tracking-[0.2em]"
              maxLength={16}
              autoComplete="off"
            />
          </Field>
          <Button className="w-full !py-3" disabled={busy}>{busy ? 'Joining…' : 'Join trip'}</Button>
        </form>
        <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
          Want to start your own? <Link to="/create" className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-500 dark:text-white dark:decoration-white/30">Create a trip</Link>
        </p>
      </Card>
    </div>
  );
}
