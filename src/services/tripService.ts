import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Timestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { generateInviteCode, percentToShares, splitEqual, toPaise } from '../utils/finance';
import type { Expense, RoomMember, SplitType } from '../types';

export interface CreateRoomInput {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  description?: string;
  currency: string;
  coverImage?: string;
}

export async function createRoom(input: CreateRoomInput, user: { uid: string; displayName: string; email: string; photoURL: string | null }) {
  const inviteCode = generateInviteCode(8);
  const batch = writeBatch(db);
  const roomRef = doc(collection(db, 'rooms'));

  batch.set(roomRef, {
    name: input.name.trim(),
    destination: input.destination.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    description: input.description?.trim() || '',
    currency: input.currency,
    coverImage: input.coverImage || '',
    inviteCode,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    status: 'active',
    memberIds: [user.uid],
  });

  const memberRef = doc(db, 'rooms', roomRef.id, 'members', user.uid);
  batch.set(memberRef, {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    role: 'admin',
    joinedAt: serverTimestamp(),
  });

  const actRef = doc(collection(db, 'rooms', roomRef.id, 'activity'));
  batch.set(actRef, {
    roomId: roomRef.id,
    type: 'room_created',
    message: `${user.displayName} created the trip “${input.name.trim()}”`,
    actorId: user.uid,
    actorName: user.displayName,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return { roomId: roomRef.id, inviteCode };
}

export async function joinRoomByCode(
  inviteCode: string,
  user: { uid: string; displayName: string; email: string; photoURL: string | null },
) {
  const code = inviteCode.trim();
  if (!code) throw new Error('Please enter an invitation code.');
  const q = query(collection(db, 'rooms'), where('inviteCode', '==', code));
  const snap = await getDocs(q);
  if (snap.empty) throw new Error('Invalid invitation code. Ask the admin for a fresh link.');
  const roomDoc = snap.docs[0];
  const roomId = roomDoc.id;
  const data = roomDoc.data();
  if (data.status === 'archived') throw new Error('This trip is archived and no longer accepts members.');
  if ((data.memberIds as string[]).includes(user.uid)) return roomId; // already a member

  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', roomId), {
    memberIds: arrayUnion(user.uid),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'rooms', roomId, 'members', user.uid), {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    role: 'member',
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(collection(db, 'rooms', roomId, 'activity')), {
    roomId,
    type: 'member_joined',
    message: `${user.displayName} joined the trip`,
    actorId: user.uid,
    actorName: user.displayName,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  return roomId;
}

export async function leaveRoom(roomId: string, user: { uid: string; displayName: string }, isAdmin: boolean, memberCount: number, adminCount: number) {
  if (isAdmin && adminCount <= 1 && memberCount > 1) {
    throw new Error('You are the only admin. Promote another member (or remove everyone) before leaving.');
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, 'rooms', roomId, 'members', user.uid));
  batch.update(doc(db, 'rooms', roomId), { memberIds: arrayRemove(user.uid), updatedAt: serverTimestamp() });
  batch.set(doc(collection(db, 'rooms', roomId, 'activity')), {
    roomId,
    type: 'member_left',
    message: `${user.displayName} left the trip`,
    actorId: user.uid,
    actorName: user.displayName,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function removeMember(roomId: string, target: RoomMember, actorName: string, actorId: string) {
  if (target.role === 'admin') throw new Error('Cannot remove another admin.');
  const batch = writeBatch(db);
  batch.delete(doc(db, 'rooms', roomId, 'members', target.uid));
  batch.update(doc(db, 'rooms', roomId), { memberIds: arrayRemove(target.uid), updatedAt: serverTimestamp() });
  batch.set(doc(collection(db, 'rooms', roomId, 'activity')), {
    roomId,
    type: 'member_removed',
    message: `${target.displayName} was removed by ${actorName}`,
    actorId,
    actorName,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export interface ExpenseFormInput {
  title: string;
  category: string;
  amountMajor: string;
  expenseType: 'individual' | 'group';
  splitType: SplitType;
  paidBy: string;
  participantIds: string[];
  customAmountsMajor?: Record<string, string>; // uid -> amount string
  customPercents?: Record<string, string>; // uid -> percent string
  expenseDateStr: string;
  notes?: string;
}

export function buildShares(
  input: ExpenseFormInput,
  membersById: Map<string, RoomMember>,
): { participants: { uid: string; displayName: string; sharePaise: number; sharePercent?: number }[]; amountPaise: number } {
  const amountPaise = toPaise(input.amountMajor);
  if (!amountPaise || amountPaise <= 0) throw new Error('Enter a valid amount greater than zero.');
  if (!input.title.trim()) throw new Error('Give the expense a title.');
  if (!input.paidBy) throw new Error('Select who paid.');

  if (input.expenseType === 'individual') {
    const m = membersById.get(input.paidBy);
    if (!m) throw new Error('Payer must be a room member.');
    return {
      amountPaise,
      participants: [{ uid: m.uid, displayName: m.displayName, sharePaise: amountPaise }],
    };
  }

  const ids = input.participantIds.length ? input.participantIds : [input.paidBy];
  if (input.splitType === 'equal') {
    const shares = splitEqual(amountPaise, ids.length);
    return {
      amountPaise,
      participants: ids.map((uid, i) => ({
        uid,
        displayName: membersById.get(uid)?.displayName || 'Member',
        sharePaise: shares[i],
      })),
    };
  }
  if (input.splitType === 'custom_amount') {
    const shares = ids.map((uid) => toPaise(input.customAmountsMajor?.[uid] || '0'));
    const sum = shares.reduce((a, b) => a + b, 0);
    if (sum !== amountPaise) throw new Error(`Custom amounts must add up to the total (${(amountPaise / 100).toFixed(2)}). Currently ${(sum / 100).toFixed(2)}.`);
    return {
      amountPaise,
      participants: ids.map((uid, i) => ({
        uid,
        displayName: membersById.get(uid)?.displayName || 'Member',
        sharePaise: shares[i],
      })),
    };
  }
  // custom percent
  const percents = ids.map((uid) => parseFloat(input.customPercents?.[uid] || '0'));
  if (percents.some((p) => !Number.isFinite(p) || p < 0)) throw new Error('Percentages must be valid numbers.');
  const shares = percentToShares(amountPaise, percents);
  if (!shares) throw new Error('Percentages must add up to 100%.');
  return {
    amountPaise,
    participants: ids.map((uid, i) => ({
      uid,
      displayName: membersById.get(uid)?.displayName || 'Member',
      sharePaise: shares[i],
      sharePercent: percents[i],
    })),
  };
}

export async function addExpense(
  roomId: string,
  input: ExpenseFormInput,
  members: RoomMember[],
  actor: { uid: string; displayName: string },
) {
  const membersById = new Map(members.map((m) => [m.uid, m]));
  const { participants, amountPaise } = buildShares(input, membersById);
  const payerName = membersById.get(input.paidBy)?.displayName || actor.displayName;

  const expenseDate = input.expenseDateStr
    ? Timestamp.fromDate(new Date(input.expenseDateStr + 'T12:00:00'))
    : Timestamp.now();

  const ref = await addDoc(collection(db, 'rooms', roomId, 'expenses'), {
    roomId,
    title: input.title.trim(),
    category: input.category,
    amountPaise,
    expenseType: input.expenseType,
    splitType: input.expenseType === 'individual' ? 'individual' : input.splitType,
    paidBy: input.paidBy,
    paidByName: payerName,
    participants,
    createdBy: actor.uid,
    createdByName: actor.displayName,
    expenseDate,
    expenseDateStr: input.expenseDateStr,
    notes: input.notes?.trim() || '',
    receiptUrl: '',
    isDeleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await addDoc(collection(db, 'rooms', roomId, 'activity'), {
    roomId,
    type: 'expense_added',
    message: `${actor.displayName} added “${input.title.trim()}” (${(amountPaise / 100).toFixed(2)})`,
    actorId: actor.uid,
    actorName: actor.displayName,
    metadata: { expenseId: ref.id },
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'rooms', roomId), { updatedAt: serverTimestamp() });
  return ref.id;
}

export async function updateExpense(
  roomId: string,
  expenseId: string,
  input: ExpenseFormInput,
  members: RoomMember[],
  actor: { uid: string; displayName: string },
) {
  const membersById = new Map(members.map((m) => [m.uid, m]));
  const { participants, amountPaise } = buildShares(input, membersById);
  const payerName = membersById.get(input.paidBy)?.displayName || actor.displayName;
  const expenseDate = input.expenseDateStr
    ? Timestamp.fromDate(new Date(input.expenseDateStr + 'T12:00:00'))
    : Timestamp.now();

  await updateDoc(doc(db, 'rooms', roomId, 'expenses', expenseId), {
    title: input.title.trim(),
    category: input.category,
    amountPaise,
    expenseType: input.expenseType,
    splitType: input.expenseType === 'individual' ? 'individual' : input.splitType,
    paidBy: input.paidBy,
    paidByName: payerName,
    participants,
    expenseDate,
    expenseDateStr: input.expenseDateStr,
    notes: input.notes?.trim() || '',
    updatedAt: serverTimestamp(),
  });
  await addDoc(collection(db, 'rooms', roomId, 'activity'), {
    roomId,
    type: 'expense_updated',
    message: `${actor.displayName} updated “${input.title.trim()}”`,
    actorId: actor.uid,
    actorName: actor.displayName,
    metadata: { expenseId },
    createdAt: serverTimestamp(),
  });
}

export async function softDeleteExpense(roomId: string, expense: Expense, actor: { uid: string; displayName: string }) {
  await updateDoc(doc(db, 'rooms', roomId, 'expenses', expense.id), {
    isDeleted: true,
    deletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await addDoc(collection(db, 'rooms', roomId, 'activity'), {
    roomId,
    type: 'expense_deleted',
    message: `${actor.displayName} deleted “${expense.title}”`,
    actorId: actor.uid,
    actorName: actor.displayName,
    metadata: { expenseId: expense.id },
    createdAt: serverTimestamp(),
  });
}

export async function recordSettlement(
  roomId: string,
  data: { payerId: string; receiverId: string; amountMajor: string; paymentDateStr: string; notes?: string },
  membersById: Map<string, RoomMember>,
  actor: { uid: string; displayName: string },
) {
  if (data.payerId === data.receiverId) throw new Error('Payer and receiver must be different people.');
  const amountPaise = toPaise(data.amountMajor);
  if (!amountPaise) throw new Error('Enter a valid settlement amount.');

  // Duplicate guard: same payer/receiver/amount within last 60s
  const existing = await getDocs(
    query(
      collection(db, 'rooms', roomId, 'settlements'),
      where('payerId', '==', data.payerId),
      where('receiverId', '==', data.receiverId),
      where('amountPaise', '==', amountPaise),
    ),
  );
  const now = Date.now();
  for (const d of existing.docs) {
    const c = d.data().createdAt as Timestamp | undefined;
    if (c && now - c.toMillis() < 60_000) throw new Error('This settlement was just recorded — possible duplicate.');
  }

  await addDoc(collection(db, 'rooms', roomId, 'settlements'), {
    roomId,
    payerId: data.payerId,
    payerName: membersById.get(data.payerId)?.displayName || 'Member',
    receiverId: data.receiverId,
    receiverName: membersById.get(data.receiverId)?.displayName || 'Member',
    amountPaise,
    paymentDate: data.paymentDateStr ? Timestamp.fromDate(new Date(data.paymentDateStr + 'T12:00:00')) : Timestamp.now(),
    paymentDateStr: data.paymentDateStr,
    notes: data.notes?.trim() || '',
    createdBy: actor.uid,
    createdAt: serverTimestamp(),
  });
  await addDoc(collection(db, 'rooms', roomId, 'activity'), {
    roomId,
    type: 'settlement_recorded',
    message: `${membersById.get(data.payerId)?.displayName} paid ${membersById.get(data.receiverId)?.displayName} ${(amountPaise / 100).toFixed(2)}`,
    actorId: actor.uid,
    actorName: actor.displayName,
    createdAt: serverTimestamp(),
  });
}

export async function deleteSettlement(roomId: string, settlementId: string) {
  await deleteDoc(doc(db, 'rooms', roomId, 'settlements', settlementId));
}
