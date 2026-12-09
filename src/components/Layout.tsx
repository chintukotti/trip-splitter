import { useState } from 'react';
import { NavLink, useNavigate, useParams, Link } from 'react-router-dom';
import { Home, Receipt, Users, Scale, BarChart3, LogOut, Plane, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Avatar } from './ui';
import ProfileModal from './ProfileModal';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { roomId } = useParams();
  const navigate = useNavigate();
  const [showProfile, setShowProfile] = useState(false);

  const roomTabs = roomId
    ? [
        { to: `/rooms/${roomId}`, label: 'Home', icon: Home, end: true },
        { to: `/rooms/${roomId}/expenses`, label: 'Expenses', icon: Receipt },
        { to: `/rooms/${roomId}/balances`, label: 'Settle', icon: Scale },
        { to: `/rooms/${roomId}/members`, label: 'Members', icon: Users },
        { to: `/rooms/${roomId}/analytics`, label: 'Stats', icon: BarChart3 },
      ]
    : [];

  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col md:max-w-5xl">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-slate-900/[0.06] bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/70">
        <div className="flex items-center gap-3 px-4 py-3">
          <Link to="/trips" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-slate-900 text-white dark:bg-white dark:text-slate-900">
              <Plane size={16} />
            </span>
            <span className="font-display text-[17px] font-bold tracking-tight">
              Trip Splitter
            </span>
          </Link>
          {user && !roomId && (
            <nav className="ml-6 hidden items-center gap-1 md:flex">
              <NavLink
                to="/trips"
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-sm font-medium transition ${isActive ? 'bg-slate-900/[0.06] text-slate-900 dark:bg-white/10 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`
                }
              >
                My trips
              </NavLink>
              <NavLink
                to="/create"
                className={({ isActive }) =>
                  `rounded-full px-3.5 py-1.5 text-sm font-medium transition ${isActive ? 'bg-slate-900/[0.06] text-slate-900 dark:bg-white/10 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`
                }
              >
                New trip
              </NavLink>
            </nav>
          )}
          <div className="ml-auto flex items-center gap-1">
            {roomId && (
              <Link
                to={`/rooms/${roomId}/expenses?action=add`}
                className="mr-1 hidden items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-2 text-[13px] font-semibold text-white transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 sm:inline-flex"
              >
                <Plus size={15} /> Add expense
              </Link>
            )}
            {user && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setShowProfile(true)}
                  title="Edit profile"
                  aria-label="Edit profile"
                  className="rounded-full transition hover:ring-2 hover:ring-slate-900/20"
                >
                  <Avatar name={user.displayName || user.email || 'U'} photoURL={user.photoURL} size="sm" />
                </button>
                <button
                  onClick={async () => {
                    await logout();
                    navigate('/', { replace: true });
                  }}
                  className="rounded-full p-2.5 text-slate-400 transition hover:bg-slate-900/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200"
                  aria-label="Logout"
                  title="Log out"
                >
                  <LogOut size={17} />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-5 sm:pb-12 md:px-6">{children}</main>

      <ProfileModal open={showProfile} onClose={() => setShowProfile(false)} />

      {/* Bottom nav (mobile) + contextual room tabs */}
      {roomId ? (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-900/[0.06] bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/80">
          <div className="mx-auto grid max-w-3xl grid-cols-5 gap-1 px-2 py-2">
            {roomTabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 rounded-2xl py-2 text-[11px] font-semibold transition ${
                    isActive
                      ? 'bg-slate-900/[0.06] text-slate-900 dark:bg-white/10 dark:text-white'
                      : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300'
                  }`
                }
              >
                <t.icon size={19} strokeWidth={2.1} />
                {t.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-900/[0.06] bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/80 sm:hidden">
          <div className="grid grid-cols-2 gap-1 px-2 py-2">
            <NavLink
              to="/trips"
              className={({ isActive }) =>
                `flex items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold ${isActive ? 'bg-slate-900/[0.06] text-slate-900 dark:bg-white/10 dark:text-white' : 'text-slate-400'}`
              }
            >
              <Home size={17} /> My trips
            </NavLink>
            <NavLink
              to="/create"
              className={({ isActive }) =>
                `flex items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold ${isActive ? 'bg-slate-900/[0.06] text-slate-900 dark:bg-white/10 dark:text-white' : 'text-slate-400'}`
              }
            >
              <Plus size={17} /> New trip
            </NavLink>
          </div>
        </nav>
      )}
    </div>
  );
}
