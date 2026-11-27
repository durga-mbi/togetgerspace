import React, { useState, useEffect, useRef } from 'react';
import {
  Palette,
  Eraser,
  Trash2,
  StickyNote,
  Plus,
  X,
} from 'lucide-react';
import { getSocket, initSocket } from '../../services/socket';

interface CanvasPanelProps {
  roomId: string;
  partnerName: string;
}

interface Sticky {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  authorName: string;
}

const COLORS = [
  { name: 'Rose', hex: '#FF6B9D' },
  { name: 'Purple', hex: '#C77DFF' },
  { name: 'Cyan', hex: '#38BDF8' },
  { name: 'Amber', hex: '#FBBF24' },
  { name: 'Mint', hex: '#4ADE80' },
  { name: 'White', hex: '#FFFFFF' },
];

export const CanvasPanel: React.FC<CanvasPanelProps> = ({ roomId, partnerName }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#FF6B9D');
  const [brushSize, setBrushSize] = useState(3);
  const [isEraser, setIsEraser] = useState(false);
  const [stickies, setStickies] = useState<Sticky[]>([]);
  const [newStickyText, setNewStickyText] = useState('');
  const [showStickyModal, setShowStickyModal] = useState(false);

  const prevPosRef = useRef<{ x: number; y: number } | null>(null);

  // Setup canvas and socket listeners
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high DPI
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const socket = getSocket() || initSocket();

    const onPartnerDraw = (data: {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      color: string;
      size: number;
    }) => {
      ctx.beginPath();
      ctx.strokeStyle = data.color;
      ctx.lineWidth = data.size;
      ctx.moveTo(data.x0, data.y0);
      ctx.lineTo(data.x1, data.y1);
      ctx.stroke();
    };

    const onCanvasCleared = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);
    };

    const onStickyAdded = (sticky: Sticky) => {
      setStickies((prev) => [...prev.filter((s) => s.id !== sticky.id), sticky]);
    };

    const onStickyDeleted = (data: { id: string }) => {
      setStickies((prev) => prev.filter((s) => s.id !== data.id));
    };

    socket.on('canvas:partner_draw', onPartnerDraw);
    socket.on('canvas:cleared', onCanvasCleared);
    socket.on('canvas:sticky_added', onStickyAdded);
    socket.on('canvas:sticky_deleted', onStickyDeleted);

    return () => {
      socket.off('canvas:partner_draw', onPartnerDraw);
      socket.off('canvas:cleared', onCanvasCleared);
      socket.off('canvas:sticky_added', onStickyAdded);
      socket.off('canvas:sticky_deleted', onStickyDeleted);
    };
  }, []);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e && e.cancelable) e.preventDefault();
    setIsDrawing(true);
    prevPosRef.current = getCanvasCoords(e);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e && e.cancelable) e.preventDefault();
    if (!isDrawing || !prevPosRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currPos = getCanvasCoords(e);
    const currentColor = isEraser ? '#130C1C' : color;
    const currentSize = isEraser ? brushSize * 4 : brushSize;

    ctx.beginPath();
    ctx.strokeStyle = currentColor;
    ctx.lineWidth = currentSize;
    ctx.moveTo(prevPosRef.current.x, prevPosRef.current.y);
    ctx.lineTo(currPos.x, currPos.y);
    ctx.stroke();

    // Broadcast stroke to partner
    const socket = getSocket() || initSocket();
    if (socket?.connected) {
      socket.emit('canvas:draw_stroke', {
        roomId,
        x0: prevPosRef.current.x,
        y0: prevPosRef.current.y,
        x1: currPos.x,
        y1: currPos.y,
        color: currentColor,
        size: currentSize,
      });
    }

    prevPosRef.current = currPos;
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    prevPosRef.current = null;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    const socket = getSocket() || initSocket();
    if (socket?.connected) {
      socket.emit('canvas:clear', { roomId });
    }
  };

  const handleAddSticky = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStickyText.trim()) return;

    const newSticky: Sticky = {
      id: Math.random().toString(36).substring(2, 9),
      text: newStickyText.trim(),
      x: 30 + Math.random() * 200,
      y: 30 + Math.random() * 150,
      color: color,
      authorName: 'You',
    };

    setStickies((prev) => [...prev, newSticky]);
    setNewStickyText('');
    setShowStickyModal(false);

    const socket = getSocket() || initSocket();
    if (socket?.connected) {
      socket.emit('canvas:add_sticky', { roomId, ...newSticky });
    }
  };

  const handleDeleteSticky = (id: string) => {
    setStickies((prev) => prev.filter((s) => s.id !== id));
    const socket = getSocket() || initSocket();
    if (socket?.connected) {
      socket.emit('canvas:delete_sticky', { roomId, id });
    }
  };

  return (
    <div
      className="flex flex-col h-full w-full max-w-5xl mx-auto rounded-3xl bg-[#120B18]/90 border border-white/5 shadow-2xl backdrop-blur-xl overflow-hidden relative p-3 sm:p-4 lg:p-6 space-y-3"
      style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
    >
      {/* ─── Canvas Toolbar ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 pb-2.5 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-rose-500/20 to-purple-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 flex-shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-semibold text-white tracking-wide">
              Shared Doodle Canvas
            </h3>
            <p className="text-[10px] sm:text-[11px] text-slate-400">
              Draw and leave notes together with {partnerName}
            </p>
          </div>
        </div>

        {/* Tools Palette */}
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#1A1024] p-1.5 rounded-2xl border border-white/5 max-w-full overflow-x-auto scrollbar-hide">
          {/* Colors */}
          <div className="flex items-center gap-1.5 px-2 border-r border-white/10">
            {COLORS.map((c) => (
              <button
                key={c.hex}
                onClick={() => {
                  setColor(c.hex);
                  setIsEraser(false);
                }}
                className={`w-5 h-5 rounded-full transition-transform transform ${
                  color === c.hex && !isEraser ? 'scale-125 ring-2 ring-white/50' : 'hover:scale-110'
                }`}
                style={{ backgroundColor: c.hex }}
                title={c.name}
              />
            ))}
          </div>

          {/* Brush Sizes */}
          <div className="flex items-center gap-1 px-2 border-r border-white/10">
            {[2, 4, 8].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setBrushSize(size);
                  setIsEraser(false);
                }}
                className={`p-1.5 rounded-lg text-xs font-mono transition-all ${
                  brushSize === size && !isEraser ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {size === 2 ? 'Fine' : size === 4 ? 'Med' : 'Bold'}
              </button>
            ))}
          </div>

          {/* Eraser */}
          <button
            onClick={() => setIsEraser(!isEraser)}
            className={`p-2 rounded-xl text-xs transition-all ${
              isEraser ? 'bg-rose-500 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
            title="Eraser"
          >
            <Eraser className="w-4 h-4" />
          </button>

          {/* Sticky Note button */}
          <button
            onClick={() => setShowStickyModal(true)}
            className="p-2 rounded-xl text-amber-300 hover:bg-amber-400/10 transition-all flex items-center gap-1 text-xs"
            title="Add sticky note"
          >
            <StickyNote className="w-4 h-4" />
            <span className="hidden sm:inline">Note</span>
          </button>

          {/* Clear */}
          <button
            onClick={handleClearCanvas}
            className="p-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-all"
            title="Clear canvas"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ─── Canvas Viewport with Live Sticky Notes Overlay ─────────── */}
      <div className="relative flex-1 min-h-[420px] rounded-2xl overflow-hidden bg-[#130C1C] border border-white/5 shadow-inner cursor-crosshair">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-full absolute inset-0 touch-none"
        />

        {/* Sticky Notes */}
        {stickies.map((s) => (
          <div
            key={s.id}
            style={{ left: s.x, top: s.y }}
            className="absolute z-10 w-44 p-3 rounded-2xl bg-gradient-to-br from-[#231533] to-[#170E22] border border-rose-500/40 shadow-xl backdrop-blur-md animate-in zoom-in-95 group"
          >
            <div className="flex items-center justify-between pb-1 border-b border-white/5 mb-1.5">
              <span className="text-[10px] text-rose-300 font-medium">
                {s.authorName}
              </span>
              <button
                onClick={() => handleDeleteSticky(s.id)}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-400 p-0.5 rounded transition-opacity"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <p className="text-xs text-white leading-relaxed font-serif break-words">
              {s.text}
            </p>
          </div>
        ))}
      </div>

      {/* ─── Add Sticky Note Modal ───────────────────────────────────── */}
      {showStickyModal && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddSticky}
            className="w-full max-w-sm p-5 rounded-3xl bg-[#1D112A] border border-rose-500/40 shadow-2xl space-y-3 animate-in zoom-in-95"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <StickyNote className="w-4 h-4 text-rose-400" />
                <span>Leave a Love Note on Canvas</span>
              </div>
              <button
                type="button"
                onClick={() => setShowStickyModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              value={newStickyText}
              onChange={(e) => setNewStickyText(e.target.value)}
              placeholder="Write a sweet reminder or note..."
              rows={3}
              className="w-full bg-[#140C1E] border border-white/10 rounded-2xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/50 resize-none"
            />

            <button
              type="submit"
              disabled={!newStickyText.trim()}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 text-white text-xs font-semibold shadow-lg shadow-rose-500/30 transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Stick on Board</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
