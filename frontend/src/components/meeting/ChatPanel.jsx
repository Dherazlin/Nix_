import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import Avatar from '../common/Avatar';
import EmptyState from '../common/EmptyState';
import SidePanel from './SidePanel';

export default function ChatPanel({ isOpen, onClose, messages = [], onSendMessage }) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    if (onSendMessage) onSendMessage(inputText.trim());
    setInputText('');
  };

  const footer = (
    <form onSubmit={handleSend}>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type a message…"
          className="flex-1 rounded-xl px-3.5 py-2.5 text-xs text-nix-text placeholder-nix-muted/50 focus:outline-none focus:ring-1 transition-all"
          style={{
            background: 'rgba(52, 42, 84, 0.6)',
            border: '1px solid rgba(57, 51, 79, 0.7)',
          }}
          onFocus={e => { e.target.style.borderColor = 'rgba(182, 161, 245, 0.4)'; }}
          onBlur={e => { e.target.style.borderColor = 'rgba(57, 51, 79, 0.7)'; }}
          aria-label="Chat message"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="p-2.5 rounded-xl transition-all disabled:opacity-30 focus:outline-none focus-visible:ring-2 focus-visible:ring-nix-lavender"
          style={{
            background: 'linear-gradient(135deg, #B6A1F5 0%, #8975C9 100%)',
            color: '#171526',
          }}
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </form>
  );

  return (
    <SidePanel isOpen={isOpen} onClose={onClose} title="Chat" icon={MessageSquare} footer={footer}>
      <div className="flex-1 space-y-3">
        {messages.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No messages yet"
            description="Send the first message to start the conversation."
            className="border-transparent bg-transparent py-10"
          />
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2 ${msg.isSelf ? 'flex-row-reverse' : 'flex-row'}`}
            >
              {!msg.isSelf && (
                <Avatar
                  src={msg.avatar}
                  name={msg.sender}
                  initials={msg.initials}
                  size="xs"
                  className="mt-0.5 shrink-0"
                />
              )}
              <div
                className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed"
                style={
                  msg.isSelf
                    ? {
                        background: 'linear-gradient(135deg, rgba(182, 161, 245, 0.25) 0%, rgba(137, 117, 201, 0.2) 100%)',
                        border: '1px solid rgba(182, 161, 245, 0.25)',
                        color: '#F8F3FF',
                        borderRadius: '16px 4px 16px 16px',
                      }
                    : {
                        background: 'rgba(52, 42, 84, 0.6)',
                        border: '1px solid rgba(57, 51, 79, 0.6)',
                        color: '#F8F3FF',
                        borderRadius: '4px 16px 16px 16px',
                      }
                }
              >
                {!msg.isSelf && (
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-nix-lavender text-[10px]">{msg.sender}</span>
                    <span className="text-[10px] text-nix-muted/60">{msg.time}</span>
                  </div>
                )}
                <p className="break-words">{msg.text}</p>
                {msg.isSelf && (
                  <div className="text-[10px] text-nix-muted/50 text-right mt-1">{msg.time}</div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>
    </SidePanel>
  );
}
