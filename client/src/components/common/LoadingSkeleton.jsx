import React from "react";

export function TableSkeleton({ rows = 5, cols = 4 }) {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-10 bg-slate-200 rounded w-full"></div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4">
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="h-8 bg-slate-100 rounded flex-1"></div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-6 bg-white rounded-xl border border-slate-200 space-y-4">
          <div className="h-6 bg-slate-200 rounded w-1/2"></div>
          <div className="h-4 bg-slate-100 rounded w-3/4"></div>
          <div className="h-10 bg-slate-100 rounded w-full"></div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="p-6 bg-white rounded-xl border border-slate-200 space-y-6 animate-pulse">
      <div className="h-8 bg-slate-200 rounded w-1/3"></div>
      <div className="grid grid-cols-2 gap-4">
        <div className="h-16 bg-slate-100 rounded"></div>
        <div className="h-16 bg-slate-100 rounded"></div>
      </div>
      <div className="h-32 bg-slate-100 rounded"></div>
    </div>
  );
}

// Re-export Dot Grid Wave Loaders for convenient unified imports
export { DotGridWaveLoader, DotGridWaveCard } from "./DotGridWaveLoader";


