import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import type { ActivityItem, Expense, Room, RoomMember, Settlement } from '../types';

function toRoom(id: string, d: DocumentData): Room {
  return { id, ...(d as Omit<Room, 'id'>) };
}

/** All rooms the current user belongs to (real-time). */
export function useRooms() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setRooms([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'rooms'), where('memberIds', 'array-contains', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => toRoom(d.id, d.data()));
        list.sort((a, b) => {
          const at = a.updatedAt?.toMillis?.() ?? 0;
          const bt = b.updatedAt?.toMillis?.() ?? 0;
          return bt - at;
        });
        setRooms(list);
        setLoading(false);
      },
      (e) => {
        setError(e.message);
        setLoading(false);
      },
    );
    return unsub;
  }, [user]);

  return { rooms, loading, error };
}

/** Single room doc (real-time). */
export function useRoom(roomId?: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(doc(db, 'rooms', roomId), (snap) => {
      setRoom(snap.exists() ? toRoom(snap.id, snap.data()) : null);
      setLoading(false);
    });
    return unsub;
  }, [roomId]);

  return { room, loading };
}

export function useMembers(roomId?: string) {
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'rooms', roomId, 'members'));
    const unsub = onSnapshot(q, (snap) => {
      setMembers(snap.docs.map((d) => d.data() as RoomMember));
      setLoading(false);
    });
    return unsub;
  }, [roomId]);

  return { members, loading };
}

export function useExpenses(roomId?: string) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'rooms', roomId, 'expenses'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setExpenses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [roomId]);

  return { expenses, loading };
}

export function useSettlements(roomId?: string) {
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, 'rooms', roomId, 'settlements'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setSettlements(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Settlement, 'id'>) })));
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [roomId]);

  return { settlements, loading };
}

export function useActivity(roomId?: string, limitN = 30) {
  const [activity, setActivity] = useState<ActivityItem[]>([]);

  useEffect(() => {
    if (!roomId) return;
    const q = query(collection(db, 'rooms', roomId, 'activity'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setActivity(
        snap.docs.slice(0, limitN).map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityItem, 'id'>) })),
      );
    });
    return unsub;
  }, [roomId, limitN]);

  return { activity };
}
