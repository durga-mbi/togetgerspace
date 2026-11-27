import React from 'react';
import { Heart } from 'lucide-react';
import { usePresenceStore } from './presenceStore';

export const LoveNudgeOverlay: React.FC = () => {
  const { activeNudge, clearNudge } = usePresenceStore();

  if (!activeNudge) return null;

  return (
    <div
      onClick={clearNudge}
      className="fixed inset-0 pointer-events-auto z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-300 cursor-pointer p-4 select-none"
      style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
    >
      {/* Radial glow background */}
      <div className="absolute w-80 sm:w-96 h-80 sm:h-96 bg-rose-500/25 rounded-full blur-3xl animate-pulse pointer-events-none" />

      {/* Floating Animated Card */}
      <div className="relative flex flex-col items-center bg-gradient-to-b from-[#1E1226] to-[#120B18] border border-rose-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl max-w-sm w-full text-center transform transition-all animate-in zoom-in-90 duration-300">
        <div className="relative mb-4">
          <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-rose-500 via-pink-500 to-rose-400 flex items-center justify-center shadow-lg shadow-rose-500/50 animate-bounce">
            <Heart className="w-10 h-10 text-white fill-white animate-pulse" />
          </div>
          <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-rose-400/40 animate-ping pointer-events-none" />
        </div>

        <h3 className="text-xl font-bold text-white font-serif mb-1">
          {activeNudge.fromUsername}
        </h3>
        <p className="text-rose-200 text-sm font-medium mb-3">
          {activeNudge.message}
        </p>

        <span className="text-xs text-muted font-sans bg-black/40 px-3 py-1 rounded-full border border-white/5">
          Tap anywhere to dismiss
        </span>
      </div>
    </div>
  );
};
