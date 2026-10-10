import React from 'react';
import { MonitorOff } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';

export default function ScreenShareModal({ isOpen, onClose, title = 'Cannot Share Screen', message }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-4 pt-1">
        <div
          className="p-4 rounded-2xl flex items-start gap-3.5"
          style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)' }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.2)', color: '#f87171' }}
          >
            <MonitorOff className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-rose-400">Sharing Notice</h4>
            <p className="text-[12px] text-nix-muted mt-1 leading-relaxed">
              {message || 'Only one participant can share their screen at a time. Wait for the current presenter to stop.'}
            </p>
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <Button variant="lavender" size="sm" onClick={onClose}>Got it</Button>
        </div>
      </div>
    </Modal>
  );
}
