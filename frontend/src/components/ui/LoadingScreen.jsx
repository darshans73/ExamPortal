import React from 'react';
import { HiOutlineAcademicCap } from 'react-icons/hi';

export default function LoadingScreen({ message = 'Loading...' }) {
  return (
    <div className="fixed inset-0 bg-dark-950 flex flex-col items-center justify-center z-50">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-600/5 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary-500/5 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative flex flex-col items-center gap-6">
        {/* Logo */}
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center shadow-glow">
          <HiOutlineAcademicCap className="w-8 h-8 text-white" />
        </div>

        {/* Spinner */}
        <div className="relative w-12 h-12">
          <div className="spinner w-12 h-12" />
          <div className="absolute inset-2 rounded-full bg-dark-950" />
        </div>

        <p className="text-dark-400 text-sm font-medium animate-pulse">{message}</p>
      </div>
    </div>
  );
}
