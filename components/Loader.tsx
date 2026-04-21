import React from 'react';

export const Loader: React.FC<{ text?: string }> = ({ text = "Consulting the Archives..." }) => (
  <div className="flex flex-col items-center justify-center py-12 space-y-4 animate-pulse text-amber-800">
    <div className="relative w-12 h-12">
       <div className="absolute inset-0 border-4 border-amber-200 rounded-full"></div>
       <div className="absolute inset-0 border-4 border-amber-600 rounded-full border-t-transparent animate-spin"></div>
    </div>
    <p className="text-sm font-serif uppercase tracking-widest">{text}</p>
  </div>
);
