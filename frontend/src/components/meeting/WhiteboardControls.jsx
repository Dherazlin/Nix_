import React from 'react';
import { Pen, Eraser, Undo, Trash2, X } from 'lucide-react';

export default function WhiteboardControls({
  color,
  setColor,
  brushSize,
  setBrushSize,
  mode,
  setMode,
  onUndo,
  onClear,
  onClose,
}) {
  const colors = [
    '#D9D1FF', // Light lavender
    '#F4C9DA', // Pink
    '#f87171', // Rose
    '#fcd34d', // Amber
    '#6ee7b7', // Emerald
    '#93c5fd', // Blue
    '#c4b5fd', // Violet
    '#ffffff',  // White
  ];

  const divider = (
    <div
      className="h-8 w-px mx-1 shrink-0"
      style={{ background: 'rgba(57, 51, 79, 0.8)' }}
    />
  );

  const toolBtn = (active, onClick, Icon, title) => (
    <button
      onClick={onClick}
      className="p-2 rounded-lg transition-all"
      style={{
        background: active ? 'rgba(182, 161, 245, 0.2)' : 'transparent',
        border: active ? '1px solid rgba(182, 161, 245, 0.3)' : '1px solid transparent',
        color: active ? '#B6A1F5' : '#B9B2CD',
      }}
      onMouseEnter={e => { if (!active) { e.currentTarget.style.background = 'rgba(52, 42, 84, 0.6)'; e.currentTarget.style.color = '#F8F3FF'; } }}
      onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#B9B2CD'; } }}
      title={title}
    >
      <Icon className="w-4 h-4" />
    </button>
  );

  return (
    <div
      className="absolute bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-1.5 p-2 rounded-2xl z-50 backdrop-blur-xl"
      style={{
        background: 'rgba(28, 24, 42, 0.95)',
        border: '1px solid rgba(57, 51, 79, 0.8)',
        boxShadow: '0 8px 32px rgba(23, 21, 38, 0.8)',
      }}
    >
      {/* Draw / Erase Tools */}
      <div className="flex items-center gap-1">
        {toolBtn(mode === 'draw', () => setMode('draw'), Pen, 'Draw')}
        {toolBtn(mode === 'erase', () => setMode('erase'), Eraser, 'Erase')}
      </div>

      {divider}

      {/* Color Swatches */}
      <div className="flex items-center gap-1 px-1">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => {
              setColor(c);
              if (mode === 'erase') setMode('draw');
            }}
            className="w-5 h-5 rounded-full transition-all duration-150"
            style={{
              backgroundColor: c,
              boxShadow:
                color === c && mode === 'draw'
                  ? `0 0 0 2px #171526, 0 0 0 3.5px ${c}`
                  : 'none',
              transform: color === c && mode === 'draw' ? 'scale(1.2)' : 'scale(1)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
            title={c}
          />
        ))}
      </div>

      {divider}

      {/* Brush Size */}
      <div className="flex items-center px-2" style={{ minWidth: '80px' }}>
        <input
          type="range"
          min="1"
          max="20"
          value={brushSize}
          onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
          className="w-full h-1.5 rounded-lg cursor-pointer"
          style={{ accentColor: '#B6A1F5', background: 'rgba(57, 51, 79, 0.8)' }}
          title="Brush size"
        />
      </div>

      {divider}

      {/* Actions */}
      <div className="flex items-center gap-1">
        {toolBtn(false, onUndo, Undo, 'Undo')}
        <button
          onClick={onClear}
          className="p-2 rounded-lg transition-all"
          style={{ color: '#B9B2CD' }}
          onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; }}
          onMouseLeave={e => { e.currentTarget.style.color = '#B9B2CD'; e.currentTarget.style.background = 'transparent'; }}
          title="Clear board"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {divider}

      {/* Close */}
      <button
        onClick={onClose}
        className="p-2 rounded-lg transition-all"
        style={{ color: '#B9B2CD' }}
        onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; }}
        onMouseLeave={e => { e.currentTarget.style.color = '#B9B2CD'; e.currentTarget.style.background = 'transparent'; }}
        title="Close whiteboard"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
