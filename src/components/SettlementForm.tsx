import { useState } from 'react';
import toast from 'react-hot-toast';
import type { RoomMember } from '../types';
import { recordSettlement } from '../services/tripService';
import { Button, Field, Input, Select, TextArea } from './ui';
import { todayStr } from '../utils/format';

export default function SettlementForm({
  roomId,
  members,
  actor,
  preset,
  onDone,
}: {
  roomId: string;
  members: RoomMember[];
  actor: { uid: string; displayName: string };
  preset?: { payerId: string; receiverId: string; amountMajor: string };
  onDone: () => void;
}) {
  const [payerId, setPayerId] = useState(preset?.payerId ?? actor.uid);
  const [receiverId, setReceiverId] = useState(preset?.receiverId ?? (members.find((m) => m.uid !== actor.uid)?.uid ?? ''));
  const [amountMajor, setAmountMajor] = useState(preset?.amountMajor ?? '');
  const [date, setDate] = useState(todayStr());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await recordSettlement(
        roomId,
        { payerId, receiverId, amountMajor, paymentDateStr: date, notes },
        new Map(members.map((m) => [m.uid, m])),
        actor,
      );
      toast.success('Settlement recorded');
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not record settlement');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Paid by (payer)">
          <Select value={payerId} onChange={(e) => setPayerId(e.target.value)}>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>{m.displayName}</option>
            ))}
          </Select>
        </Field>
        <Field label="Received by">
          <Select value={receiverId} onChange={(e) => setReceiverId(e.target.value)}>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>{m.displayName}</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount">
          <Input inputMode="decimal" placeholder="0.00" value={amountMajor} onChange={(e) => setAmountMajor(e.target.value)} />
        </Field>
        <Field label="Payment date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <Field label="Notes (optional)">
        <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Cash / UPI / bank transfer…" />
      </Field>
      <Button className="w-full" onClick={submit} disabled={saving}>
        {saving ? 'Recording…' : 'Record payment'}
      </Button>
    </div>
  );
}
