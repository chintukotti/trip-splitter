import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { createRoom } from '../services/tripService';
import { useAuth } from '../contexts/AuthContext';
import { Button, Card, Field, Input, Select, TextArea } from '../components/ui';
import CoverImage from '../components/CoverImage';
import { CURRENCIES } from '../types';
import { todayStr } from '../utils/format';
import { PRESET_COVERS, normalizeImageUrl } from '../utils/cover';

export default function CreateTrip() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState(todayStr());
  const [description, setDescription] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [coverImage, setCoverImage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !destination.trim()) {
      toast.error('Trip name and destination are required.');
      return;
    }
    if (endDate < startDate) {
      toast.error('End date cannot be before start date.');
      return;
    }
    setBusy(true);
    try {
      const cleanCover = normalizeImageUrl(coverImage);
      if (coverImage.trim() && !cleanCover) {
        toast.error('That cover URL is not a direct image link. Pick a preset or use "Copy image address".');
        setBusy(false);
        return;
      }
      const { roomId } = await createRoom(
        { name, destination, startDate, endDate, description, currency, coverImage: cleanCover },
        {
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Traveler',
          email: user.email || '',
          photoURL: user.photoURL,
        },
      );
      toast.success('Trip created! Invite your friends 🎉');
      navigate(`/rooms/${roomId}`, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create trip');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-400">New room</p>
      <h1 className="mt-0.5 font-display text-[26px] font-bold tracking-tight">Create a trip</h1>
      <p className="text-sm text-slate-500">You'll become the admin of this room.</p>
      <Card className="mt-4 p-5">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Trip name">
            <Input placeholder="e.g. Goa Getaway 2026" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </Field>
          <Field label="Destination">
            <Input placeholder="e.g. Goa, India" value={destination} onChange={(e) => setDestination(e.target.value)} maxLength={80} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date">
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
            <Field label="End date">
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Currency">
              <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Cover image URL (optional)" hint='Paste a direct image link (ends in .jpg/.png) or pick a preset below. Tip: right-click an image → "Copy image address". Google Drive share links work too.'>
              <Input placeholder="https://…" value={coverImage} onChange={(e) => setCoverImage(e.target.value)} inputMode="url" />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-[13px] font-semibold text-slate-700 dark:text-slate-300">Or pick a cover</p>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_COVERS.map((p) => {
                const active = normalizeImageUrl(coverImage) === p.url;
                return (
                  <button
                    type="button"
                    key={p.url}
                    title={p.label}
                    onClick={() => setCoverImage((cur) => (normalizeImageUrl(cur) === p.url ? '' : p.url))}
                    className={`overflow-hidden rounded-xl ring-2 transition ${active ? 'ring-brand-500' : 'ring-transparent hover:ring-slate-300'}`}
                  >
                    <img src={p.url} alt={p.label} loading="lazy" referrerPolicy="no-referrer" className="h-16 w-full object-cover" />
                  </button>
                );
              })}
            </div>
          </div>
          <Field label="Description (optional)">
            <TextArea placeholder="Plans, stays, notes for the group…" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
          </Field>
          {coverImage.trim() ? (
            normalizeImageUrl(coverImage) ? (
              <CoverImage src={coverImage} seed={name || 'new'} alt="Cover preview" className="h-36 w-full rounded-2xl" />
            ) : (
              <p className="rounded-2xl bg-amber-50 p-3 text-[13px] font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                ⚠️ That URL won't load as an image (search-result / page links don't work). Use right-click → "Copy image address", or pick a preset above.
              </p>
            )
          ) : null}
          <Button className="w-full" disabled={busy}>{busy ? 'Creating…' : 'Create trip room'}</Button>
        </form>
      </Card>
    </div>
  );
}
