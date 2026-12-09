import type { Timestamp } from 'firebase/firestore';

export type Role = 'admin' | 'member';
export type RoomStatus = 'active' | 'completed' | 'archived';
export type ExpenseType = 'individual' | 'group';
export type SplitType = 'equal' | 'custom_amount' | 'custom_percent' | 'individual';

export interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  createdAt?: Timestamp;
}

export interface Room {
  id: string;
  name: string;
  destination: string;
  startDate: string; // yyyy-mm-dd
  endDate: string;
  description?: string;
  currency: string; // INR, USD, ...
  coverImage?: string;
  inviteCode: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  status: RoomStatus;
  memberIds: string[];
}

export interface RoomMember {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  role: Role;
  joinedAt?: Timestamp;
}

export interface ExpenseParticipant {
  uid: string;
  displayName: string;
  sharePaise: number;
  sharePercent?: number;
}

export interface Expense {
  id: string;
  roomId: string;
  title: string;
  category: string;
  amountPaise: number;
  expenseType: ExpenseType;
  splitType: SplitType;
  paidBy: string;
  paidByName: string;
  participants: ExpenseParticipant[];
  createdBy: string;
  createdByName: string;
  expenseDate?: Timestamp;
  expenseDateStr?: string;
  notes?: string;
  receiptUrl?: string;
  isDeleted?: boolean;
  deletedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Settlement {
  id: string;
  roomId: string;
  payerId: string;
  payerName: string;
  receiverId: string;
  receiverName: string;
  amountPaise: number;
  paymentDate?: Timestamp;
  paymentDateStr?: string;
  notes?: string;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface ActivityItem {
  id: string;
  roomId: string;
  type:
    | 'room_created'
    | 'member_joined'
    | 'member_removed'
    | 'member_left'
    | 'expense_added'
    | 'expense_updated'
    | 'expense_deleted'
    | 'settlement_recorded'
    | 'room_archived'
    | 'room_updated';
  message: string;
  actorId: string;
  actorName: string;
  createdAt?: Timestamp;
}

export interface MemberBalance {
  uid: string;
  displayName: string;
  photoURL: string | null;
  role: Role;
  totalPaidPaise: number; // group expenses paid
  totalOwedPaise: number; // group shares owed
  personalSpentPaise: number;
  netPaise: number; // paid - owed adjusted by settlements
  settlementPaidPaise: number;
  settlementReceivedPaise: number;
}

export interface SettlementSuggestion {
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  amountPaise: number;
}

export const EXPENSE_CATEGORIES = [
  'Food & Restaurants',
  'Transportation',
  'Accommodation',
  'Shopping',
  'Entertainment',
  'Tickets & Activities',
  'Fuel',
  'Groceries',
  'Personal Expenses',
  'Other',
] as const;

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR — Indian Rupee' },
  { code: 'USD', symbol: '$', label: 'USD — US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP — British Pound' },
  { code: 'AED', symbol: 'د.إ', label: 'AED — UAE Dirham' },
  { code: 'SGD', symbol: 'S$', label: 'SGD — Singapore Dollar' },
] as const;
