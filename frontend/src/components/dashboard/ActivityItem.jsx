import React from 'react';
import { PhoneCall, CalendarPlus, FileText, UserCheck } from 'lucide-react';

const iconMap = {
  meeting_ended:    { Icon: PhoneCall,    color: '#8975C9', bg: 'rgba(137, 117, 201, 0.12)', border: 'rgba(137, 117, 201, 0.2)' },
  meeting_scheduled:{ Icon: CalendarPlus, color: '#B6A1F5', bg: 'rgba(182, 161, 245, 0.10)', border: 'rgba(182, 161, 245, 0.18)' },
  file_shared:      { Icon: FileText,     color: '#F4C9DA', bg: 'rgba(244, 201, 218, 0.10)', border: 'rgba(244, 201, 218, 0.18)' },
  meeting_joined:   { Icon: UserCheck,    color: '#6ee7b7', bg: 'rgba(110, 231, 183, 0.10)', border: 'rgba(110, 231, 183, 0.18)' },
};

export default function ActivityItem({ activity }) {
  const cfg = iconMap[activity.type] || iconMap.meeting_ended;
  const { Icon } = cfg;

  return (
    <div
      className="flex items-start gap-3 py-3 last:border-0"
      style={{ borderBottom: '1px solid rgba(57, 51, 79, 0.4)' }}
    >
      <div
        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
        style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
      >
        <Icon className="w-3.5 h-3.5" style={{ color: cfg.color }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-nix-text leading-snug truncate">
          {activity.title}
        </p>
        <p className="text-[11px] text-nix-muted leading-tight truncate mt-0.5">
          {activity.subtitle}
        </p>
      </div>
      <span className="text-[10px] text-nix-muted/60 font-medium whitespace-nowrap pl-2 mt-0.5">
        {activity.time}
      </span>
    </div>
  );
}
