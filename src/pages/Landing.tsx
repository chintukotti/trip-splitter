import { Link, useNavigate } from 'react-router-dom';
import { Plane, ArrowRight, Check } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-full flex-col bg-white text-slate-900">
      {/* Nav */}
      <header>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-5 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-slate-900 text-white">
            <Plane size={16} />
          </span>
          <span className="font-display text-[17px] font-bold tracking-tight">Trip Splitter</span>
          <div className="ml-auto flex items-center gap-2">
            {!loading && user ? (
              <button
                onClick={() => navigate('/trips')}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                Open app
              </button>
            ) : (
              <>
                <Link to="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-900/5">
                  Log in
                </Link>
                <Link to="/signup" className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center px-5 pb-16 pt-14 text-center sm:pt-24">
        <p className="inline-flex items-center gap-2 rounded-full border border-slate-900/10 bg-slate-900/[0.03] px-3.5 py-1.5 text-xs font-semibold text-slate-600">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Group expenses for trips
        </p>
        <h1 className="mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
          Trip money,
          <br />
          minus the math.
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-500">
          Create a trip, invite friends with a link, and settle up
          with the fewest payments possible.
        </p>
        <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {!loading && user ? (
            <>
              <button
                onClick={() => navigate('/trips')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-[15px] font-semibold text-white transition hover:bg-slate-700"
              >
                Go to my trips <ArrowRight size={16} />
              </button>
              <button
                onClick={() => navigate('/create')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-6 py-3 text-[15px] font-semibold transition hover:border-slate-300 hover:bg-slate-50"
              >
                New trip
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => navigate('/signup')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-[15px] font-semibold text-white transition hover:bg-slate-700"
              >
                Start free <ArrowRight size={16} />
              </button>
              <button
                onClick={() => navigate('/join')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-6 py-3 text-[15px] font-semibold transition hover:border-slate-300 hover:bg-slate-50"
              >
                Join a trip
              </button>
            </>
          )}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-[13px] text-slate-400">
          {['Free to use', 'No card required', 'Works on any phone'].map((t) => (
            <span key={t} className="inline-flex items-center gap-1.5">
              <Check size={13} className="text-emerald-500" /> {t}
            </span>
          ))}
        </div>

        {/* Simple steps */}
        <div className="mt-16 grid w-full gap-6 border-t border-slate-900/[0.07] pt-8 text-left sm:grid-cols-3 sm:gap-4 sm:text-center">
          {[
            { n: '1', title: 'Create a trip', desc: 'Name it, set dates and currency.' },
            { n: '2', title: 'Invite friends', desc: 'Share one link, they join in seconds.' },
            { n: '3', title: 'Spend & settle', desc: 'Log expenses, clear up in one tap.' },
          ].map((s) => (
            <div key={s.n}>
              <p className="font-display text-sm font-bold text-slate-300">{s.n}</p>
              <p className="mt-1 text-[15px] font-semibold">{s.title}</p>
              <p className="mt-0.5 text-sm text-slate-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-slate-900/[0.07]">
        <div className="mx-auto flex max-w-3xl items-center justify-center px-5 py-5 text-[13px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Plane size={13} /> Trip Splitter
          </span>
        </div>
      </footer>
    </div>
  );
}
