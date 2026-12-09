import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import AuthLayout from '../components/AuthLayout';
import GoogleIcon from '../components/GoogleIcon';
import { Button, Field, Input } from '../components/ui';

export default function Login() {
  const { login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/trips';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Enter email and password.');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back!');
      navigate(next, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? friendlyAuthError(err.message) : 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      await loginWithGoogle();
      toast.success('Signed in with Google');
      navigate(next, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? friendlyAuthError(err.message) : 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to pick up right where you left off."
      footer={
        <>
          New here? <Link to={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-500 dark:text-white dark:decoration-white/30">Create an account</Link>
          <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
          <Link to="/join" className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200">Join a trip</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button className="w-full !py-3" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400">
        <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" /> or continue with <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
      </div>
      <Button variant="outline" className="w-full !py-3" onClick={google} disabled={busy}>
        <GoogleIcon /> Continue with Google
      </Button>
    </AuthLayout>
  );
}

export function friendlyAuthError(msg: string): string {
  if (msg.includes('user-not-found') || msg.includes('wrong-password') || msg.includes('invalid-credential'))
    return 'Incorrect email or password.';
  if (msg.includes('email-already-in-use')) return 'This email is already registered. Try logging in.';
  if (msg.includes('weak-password')) return 'Password should be at least 6 characters.';
  if (msg.includes('invalid-email')) return 'Please enter a valid email address.';
  if (msg.includes('popup-closed')) return 'Google sign-in was cancelled.';
  if (msg.includes('operation-not-allowed')) return 'This sign-in method is not enabled. Enable it in Firebase Console → Authentication.';
  return msg;
}
