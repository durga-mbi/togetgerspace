import React, { useEffect, useRef } from 'react';
import { Logo } from '@/components/ui/Logo';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const scrollFocusedInputIntoView = () => {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        container.contains(active) &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
      ) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          window.scrollTo(0, 0);
          active.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      }
    };

    const handleViewportResize = () => {
      window.scrollTo(0, 0);
      scrollFocusedInputIntoView();
    };

    container.addEventListener('focusin', scrollFocusedInputIntoView);
    window.visualViewport?.addEventListener('resize', handleViewportResize);

    return () => {
      if (timer) clearTimeout(timer);
      container.removeEventListener('focusin', scrollFocusedInputIntoView);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
    };
  }, []);

  return (
    <div
      ref={scrollContainerRef}
      className="h-full w-full bg-[#FBFAF8] flex flex-col items-center px-5 py-6 sm:py-10 overflow-y-auto overflow-x-hidden overscroll-contain"
    >
      <div className="w-full max-w-[400px] my-auto">
        <div className="mb-6 flex items-center justify-center gap-2 text-[#1B1A17]">
          <Logo size={22} />
          <span className="text-[17px] font-semibold tracking-tight">
            TogetherSpace
          </span>
        </div>
        <div className="bg-white border border-[#E8E4DD] rounded-[16px] p-6 sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
};
