import { Link } from 'react-router-dom';
import { Plane, Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from './ui';

const POINTS = ['Live sync for the whole group', 'Paise-accurate settlements', 'Excel & PDF trip reports'];

/**
 * Split-screen auth shell: brand panel on desktop, focused form card.
 * Centered single column on mobile.
 */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-full w-full max-w-5xl flex-1 items-center gap-6 px-4 py-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
      {/* Brand panel (desktop) */}
      <div className="relative hidden overflow-hidden rounded-[28px] bg-slate-900 p-10 text-white lg:block dark:bg-slate-900 dark:ring-1 dark:ring-white/10">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: 'radial-gradient(28rem 18rem at 85% -5%, rgba(129,140,248,0.35), transparent 60%)' }}
        />
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-900">
              <Plane size={17} />
            </span>
            <span className="font-display text-lg font-bold tracking-tight">Trip Splitter</span>
          </Link>
          <h2 className="mt-10 font-display text-[34px] font-bold leading-[1.1] tracking-tight">
            Trip money,
            <br />
            minus the math.
          </h2>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-white/60">
            Rooms, smart splits, and one-tap settle-ups — everyone stays in sync.
          </p>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-sm font-medium text-white/85">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                  <Check size={13} strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/50">Goa Getaway</p>
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">Settling up</span>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-sm">
              <p><span className="font-semibold">Ravi</span> <span className="text-white/45">→ Satya</span></p>
              <p className="tnum font-bold">₹4,120</p>
            </div>
          </div>
        </div>
      </div>

      {/* Form column */}
      <div className="mx-auto w-full max-w-md lg:mx-0">
        <Link to="/" className="mb-5 inline-flex items-center gap-2.5 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            <Plane size={17} />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">Trip Splitter</span>
        </Link>
        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-[26px] font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </Card>
        {footer && <div className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</div>}
      </div>
    </div>
  );
}
