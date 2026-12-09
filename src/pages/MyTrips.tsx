import { Link } from 'react-router-dom';
import { Plus, MapPin, Users, CalendarDays } from 'lucide-react';
import { useRooms } from '../hooks/useFirestore';
import { Button, Card, EmptyState, SkeletonList } from '../components/ui';
import CoverImage from '../components/CoverImage';
import { formatDateStr } from '../utils/format';

export default function MyTrips() {
  const { rooms, loading } = useRooms();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-400">Trips</p>
          <h1 className="mt-0.5 font-display text-[26px] font-bold tracking-tight">My trips</h1>
          <p className="text-sm text-slate-500">{rooms.length} trip{rooms.length === 1 ? '' : 's'}</p>
        </div>
        <Link to="/create">
          <Button><Plus size={16} /> New trip</Button>
        </Link>
      </div>

      {loading ? (
        <div className="mt-5"><SkeletonList /></div>
      ) : rooms.length === 0 ? (
        <Card className="mt-5">
          <EmptyState
            icon="🧳"
            title="No trips yet"
            subtitle="Create your first trip room or join one with an invitation code."
            action={
              <div className="flex gap-2">
                <Link to="/create"><Button><Plus size={16} /> Create trip</Button></Link>
                <Link to="/join"><Button variant="outline">Join trip</Button></Link>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {rooms.map((r) => (
            <Link key={r.id} to={`/rooms/${r.id}`}>
              <Card className="overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-pop">
                <div className="relative">
                  <CoverImage src={r.coverImage} seed={r.id} alt={r.name} className="h-28 w-full" />
                  <span
                    className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold text-white ring-1 ring-white/25 backdrop-blur-md ${
                      r.status === 'active' ? 'bg-emerald-500/30' : 'bg-slate-950/40'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <div className="p-4">
                  <h2 className="font-display font-bold leading-tight tracking-tight">{r.name}</h2>
                  <p className="mt-1 flex items-center gap-1 text-[13px] text-slate-500">
                    <MapPin size={13} /> {r.destination || '—'}
                  </p>
                  <p className="mt-1 flex items-center gap-3 text-[13px] text-slate-500">
                    <span className="flex items-center gap-1"><CalendarDays size={13} /> {formatDateStr(r.startDate)} – {formatDateStr(r.endDate)}</span>
                    <span className="flex items-center gap-1"><Users size={13} /> {r.memberIds.length}</span>
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
