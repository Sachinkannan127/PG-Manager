import React, { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";

/**
 * DotGridWaveLoader
 * An undulating, rhythmic Dot Grid Wave loading animation.
 * Features:
 * - Staggered diagonal wave pulsation across a matrix of circular glowing dots.
 * - Dynamic reassuring status updates when loading takes extra time.
 * - Support for full-screen backdrop or inline cards/sections.
 */
export function DotGridWaveLoader({
  fullscreen = false,
  size = "md", // "sm" (3x3), "md" (4x4, default), "lg" (5x5)
  message = "Loading PG Operations Cloud...",
  submessage,
  showTimerMessage = true,
  className = "",
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const config = {
    sm: { rows: 3, cols: 3, dotSize: "w-2.5 h-2.5", step: 120, boxPadding: "p-4" },
    md: { rows: 4, cols: 4, dotSize: "w-3 h-3 sm:w-3.5 sm:h-3.5", step: 105, boxPadding: "p-5 sm:p-6" },
    lg: { rows: 5, cols: 5, dotSize: "w-3 h-3 sm:w-3.5 sm:h-3.5", step: 90, boxPadding: "p-6 sm:p-7" },
  }[size] || { rows: 4, cols: 4, dotSize: "w-3 h-3 sm:w-3.5 sm:h-3.5", step: 105, boxPadding: "p-5 sm:p-6" };

  // Context-aware message when the application is taking time to load
  const dynamicSubmessage = submessage
    ? submessage
    : elapsed >= 6
    ? "Taking a bit longer than usual... checking cloud connection"
    : elapsed >= 2.5
    ? "Synchronizing real-time data with cloud..."
    : "Preparing dedicated workspace...";

  const content = (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center select-none ${className}`}
    >
      {/* Wave container with glowing backdrop halo */}
      <div className="relative flex items-center justify-center mb-5 sm:mb-6">
        {/* Soft radial backdrop halo */}
        <div className="absolute inset-0 -m-6 sm:-m-8 bg-gradient-to-tr from-indigo-500/20 via-purple-500/20 to-fuchsia-500/15 dark:from-indigo-500/25 dark:via-purple-500/25 dark:to-fuchsia-500/20 rounded-full blur-2xl animate-pulse pointer-events-none" />

        {/* Glassmorphism container holding the dot grid */}
        <div className={`relative ${config.boxPadding} rounded-2xl sm:rounded-3xl bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 shadow-xl backdrop-blur-md`}>
          <div
            className="grid items-center justify-center"
            style={{
              gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
              gap: size === "sm" ? "8px" : "11px",
            }}
          >
            {Array.from({ length: config.rows }).map((_, r) =>
              Array.from({ length: config.cols }).map((_, c) => (
                <span
                  key={`${r}-${c}`}
                  className={`${config.dotSize} rounded-full animate-dot-grid-wave inline-block`}
                  style={{
                    animationDelay: `${(r + c) * config.step}ms`,
                  }}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Primary & Secondary status text */}
      <div className="space-y-1.5 max-w-xs sm:max-w-sm px-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800/80 shadow-xs mb-1">
          <Sparkles className="w-3 h-3 text-indigo-500 animate-pulse" />
          <span>PG Manager Cloud</span>
        </div>

        <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 tracking-tight">
          {message}
        </h3>

        {showTimerMessage && (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium transition-all duration-300">
            {dynamicSubmessage}
          </p>
        )}

        {elapsed >= 8 && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1 animate-pulse">
            Slow connection detected. Still attempting to synchronize...
          </p>
        )}
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md p-4 transition-colors">
        {content}
      </div>
    );
  }

  return content;
}

/**
 * Card container with embedded Dot Grid Wave loader for sections/dashboards
 */
export function DotGridWaveCard({
  message = "Loading section data...",
  submessage,
  size = "md",
  className = "",
}) {
  return (
    <div
      className={`p-8 sm:p-12 bg-white/70 dark:bg-slate-900/70 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm backdrop-blur-xs flex items-center justify-center ${className}`}
    >
      <DotGridWaveLoader size={size} message={message} submessage={submessage} />
    </div>
  );
}

export default DotGridWaveLoader;
