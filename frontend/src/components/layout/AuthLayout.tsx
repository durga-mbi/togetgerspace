import React from 'react';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-dvh w-full bg-[#F9FAFB] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 text-center">
          <span className="text-lg font-semibold tracking-tight text-gray-900">
            TogetherSpace
          </span>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg shadow-xs p-6 sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
};
