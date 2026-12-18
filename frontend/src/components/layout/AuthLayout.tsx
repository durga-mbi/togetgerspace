import React from 'react';
import { Logo } from '@/components/ui/Logo';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-dvh w-full bg-[#FBFAF8] flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-[400px]">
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
