import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useParams, Outlet } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Signup from './pages/Signup';
import MyTrips from './pages/MyTrips';
import CreateTrip from './pages/CreateTrip';
import JoinTrip from './pages/JoinTrip';
import RoomDashboard from './pages/RoomDashboard';
import ExpensesPage from './pages/ExpensesPage';
import MembersPage from './pages/MembersPage';
import BalancesPage from './pages/BalancesPage';
import AnalyticsPage from './pages/AnalyticsPage';
import { Card, Skeleton } from './components/ui';

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-md space-y-3 px-5 py-10">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  return children;
}

/** Handles /join/:code — preserves invite if logged out, joins if logged in. */
function JoinByCodeRoute() {
  const { code = '' } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      sessionStorage.setItem('ts-pending-invite', code);
      navigate(`/login?next=${encodeURIComponent(`/join/${code}`)}`, { replace: true });
    }
    // If logged in, the JoinTrip component below performs the join.
  }, [user, loading, code, navigate]);

  if (loading) return <div className="p-8 text-center text-sm text-slate-500">Loading invite…</div>;
  if (!user) return null;
  return <JoinTrip />;
}

/** After login, if a pending invite was saved, bounce to it. */
function PendingInviteBouncer() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || !user) return;
    const pending = sessionStorage.getItem('ts-pending-invite');
    if (pending && window.location.pathname !== `/join/${pending}`) {
      navigate(`/join/${pending}`, { replace: true });
    }
  }, [user, loading, navigate]);
  return null;
}

function RoomLayout() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

function AppLayout() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <PendingInviteBouncer />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/join" element={<Layout><JoinTrip /></Layout>} />
            <Route path="/join/:code" element={<Layout><JoinByCodeRoute /></Layout>} />

            <Route element={<Protected><AppLayout /></Protected>}>
              <Route path="/trips" element={<MyTrips />} />
              <Route path="/create" element={<CreateTrip />} />
            </Route>

            <Route path="/rooms/:roomId" element={<Protected><RoomLayout /></Protected>}>
              <Route index element={<RoomDashboard />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="members" element={<MembersPage />} />
              <Route path="balances" element={<BalancesPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
            </Route>

            <Route
              path="*"
              element={
                <Layout>
                  <Card className="p-10 text-center">
                    <p className="text-5xl">🧭</p>
                    <h1 className="mt-3 text-xl font-extrabold">Page not found</h1>
                    <a href="/trips" className="mt-2 inline-block text-sm font-bold text-brand-600">Back to trips →</a>
                  </Card>
                </Layout>
              }
            />
          </Routes>
          <Toaster position="top-center" toastOptions={{ duration: 3200 }} />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
