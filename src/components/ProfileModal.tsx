import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { updateProfile } from 'firebase/auth';
import { collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import { Avatar, Button, Field, Input, Modal } from './ui';

export default function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setName(user?.displayName || '');
  }, [open, user]);

  const save = async () => {
    const clean = name.trim().slice(0, 40);
    if (clean.length < 2) {
      toast.error('Please enter a name with at least 2 characters.');
      return;
    }
    if (!user) return;
    if (clean === (user.displayName || '')) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: clean });
      await updateDoc(doc(db, 'users', user.uid), { displayName: clean });
      // Update the member name in every trip room (so "paid by" pickers show the new name)
      const snap = await getDocs(query(collection(db, 'rooms'), where('memberIds', 'array-contains', user.uid)));
      await Promise.all(
        snap.docs.map((r) =>
          updateDoc(doc(db, 'rooms', r.id, 'members', user.uid), { displayName: clean }).catch(() => {}),
        ),
      );
      toast.success('Profile updated');
      onClose();
    } catch {
      toast.error('Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <div className="flex items-center gap-3">
        <Avatar name={name.trim() || user?.displayName || 'U'} photoURL={user?.photoURL} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold">{user?.displayName || 'Traveler'}</p>
          <p className="truncate text-[13px] text-slate-500">{user?.email || ''}</p>
        </div>
      </div>
      <div className="mt-4">
        <Field label="Display name" hint="Shown to your trip mates in members, expenses and settlements.">
          <Input
            placeholder="e.g. Satya"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="name"
          />
        </Field>
      </div>
      <Button className="mt-4 w-full" onClick={save} disabled={saving}>
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
      <p className="mt-3 text-center text-xs text-slate-400">
        Past expenses keep the name they were saved with.
      </p>
    </Modal>
  );
}
