import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import AuthLayout from '../components/AuthLayout';
import GoogleIcon from '../components/GoogleIcon';
import { Button, Field, Input } from '../components/ui';
import { friendlyAuthError } from './Login';

export default function Signup() {
  const { signup, loginWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/trips';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email || password.length < 6) {
      toast.error('Enter your name, a valid email, and a 6+ character password.');
      return;
    }
    setBusy(true);
    try {
      await signup(name.trim(), email.trim(), password);
      toast.success('Account created — welcome!');
      navigate(next, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? friendlyAuthError(err.message) : 'Signup failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free forever. Set up your first trip in a minute."
      footer={
        <>
          Already have an account? <Link to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-500 dark:text-white dark:decoration-white/30">Log in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Display name">
          <Input placeholder="What should friends call you?" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" />
        </Field>
        <Field label="Email">
          <Input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" hint="Minimum 6 characters">
          <Input type="password" autoComplete="new-password" placeholder="Choose a password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button className="w-full !py-3" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400">
        <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" /> or continue with <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
      </div>
      <Button
        variant="outline"
        className="w-full !py-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await loginWithGoogle();
            navigate(next, { replace: true });
          } catch (err) {
            toast.error(err instanceof Error ? friendlyAuthError(err.message) : 'Google sign-in failed');
          } finally {
            setBusy(false);
          }
        }}
      >
        <GoogleIcon /> Continue with Google
      </Button>
    </AuthLayout>
  );
}
