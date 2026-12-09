import { useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Check, Share2 } from 'lucide-react';
import { Modal, Button } from './ui';
import { inviteLink } from '../utils/format';

export default function InviteModal({ open, onClose, inviteCode, roomName }: { open: boolean; onClose: () => void; inviteCode: string; roomName: string }) {
  const [copied, setCopied] = useState(false);
  const link = inviteLink(inviteCode);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success('Invitation link copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy — long-press to copy manually');
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `Join ${roomName} on Trip Splitter`, text: `Join my trip “${roomName}”!`, url: link });
      } catch {
        /* dismissed */
      }
    } else {
      copy();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Invite to ${roomName}`}>
      <p className="text-sm text-slate-500">Anyone with this link can request to join. The code is:</p>
      <div className="mt-3 flex items-center justify-center rounded-2xl bg-slate-100 py-4 dark:bg-slate-800">
        <span className="text-2xl font-black tracking-[0.3em]">{inviteCode}</span>
      </div>
      <div className="mt-3 break-all rounded-2xl border border-dashed border-slate-300 p-3 text-sm dark:border-slate-700">
        {link}
      </div>
      <div className="mt-4 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Button className="flex-1" onClick={share}>
          <Share2 size={16} /> Share
        </Button>
      </div>
    </Modal>
  );
}
