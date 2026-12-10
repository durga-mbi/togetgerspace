import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { usePresenceStore } from './presenceStore';

interface NudgeItem {
  id: number;
  fromUsername: string;
}

const BURST_HEARTS = [
  { tx: '-56px', ty: '-48px', scale: 0.55, delay: '40ms', color: 'text-pink-400 fill-pink-400' },
  { tx: '58px', ty: '-44px', scale: 0.5, delay: '70ms', color: 'text-rose-400 fill-rose-400' },
  { tx: '-44px', ty: '42px', scale: 0.45, delay: '90ms', color: 'text-rose-300 fill-rose-300' },
  { tx: '48px', ty: '40px', scale: 0.5, delay: '60ms', color: 'text-pink-300 fill-pink-300' },
];

let nextNudgeId = 1;

export const LoveNudgeOverlay: React.FC = () => {
  const { activeNudge, clearNudge } = usePresenceStore();
  const [nudges, setNudges] = useState<NudgeItem[]>([]);

  useEffect(() => {
    if (!activeNudge) return;
    const id = nextNudgeId++;
    setNudges((prev) => [...prev.slice(-12), { id, fromUsername: activeNudge.fromUsername }]);
    clearNudge();

    const timer = setTimeout(() => {
      setNudges((prev) => prev.filter((n) => n.id !== id));
    }, 1000);
    return () => clearTimeout(timer);
  }, [activeNudge, clearNudge]);

  if (nudges.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 flex flex-col items-center justify-center select-none">
      {nudges.map((item) => (
        <div key={item.id} className="absolute flex flex-col items-center">
          {BURST_HEARTS.map((h, idx) => (
            <Heart
              key={idx}
              className={`ig-burst-heart absolute w-10 h-10 ${h.color}`}
              style={
                {
                  '--tx': h.tx,
                  '--ty': h.ty,
                  '--s': h.scale,
                  animationDelay: h.delay,
                } as React.CSSProperties
              }
            />
          ))}

          <div className="ig-heart-pop flex flex-col items-center gap-2">
            <div className="p-4 rounded-full bg-white border border-pink-200 shadow-md">
              <Heart className="w-16 h-16 text-rose-500 fill-rose-500" />
            </div>
            <span className="px-3 py-1 rounded-full bg-white border border-pink-200 text-xs font-medium text-gray-800 shadow-xs">
              {item.fromUsername}
            </span>
          </div>
        </div>
      ))}

      <style>{`
        @keyframes igHeartPop {
          0% { opacity: 0; transform: scale(0.3); }
          25% { opacity: 1; transform: scale(1.2); }
          45% { opacity: 1; transform: scale(0.95); }
          75% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(1.06); }
        }
        @keyframes igBurstHeart {
          0% { opacity: 0; transform: translate(0, 0) scale(0.2); }
          30% { opacity: 1; transform: translate(calc(var(--tx) * 0.6), calc(var(--ty) * 0.6)) scale(var(--s)); }
          100% { opacity: 0; transform: translate(var(--tx), var(--ty)) scale(calc(var(--s) * 0.8)); }
        }
        .ig-heart-pop {
          animation: igHeartPop 1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .ig-burst-heart {
          animation: igBurstHeart 0.95s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>
    </div>
  );
};
