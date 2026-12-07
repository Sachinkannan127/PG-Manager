import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export function ThemeToggle({
  variant = "header",
  showLabel = false,
  className = "",
}) {
  const { theme, isDark, toggleTheme } = useTheme();

  if (variant === "floating") {
    return (
      <button
        onClick={toggleTheme}
        type="button"
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-xl backdrop-blur-md border shadow-sm transition-all duration-300 cursor-pointer ${
          isDark
            ? "bg-slate-900/90 border-slate-700/80 text-amber-300 hover:bg-slate-850 hover:border-slate-600 shadow-slate-950/40"
            : "bg-white/90 border-slate-200/90 text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-slate-200/60"
        } ${className}`}
      >
        <div className="relative w-4 h-4 flex items-center justify-center">
          <Sun
            className={`w-4 h-4 transition-all duration-300 ${
              isDark
                ? "rotate-0 scale-100 opacity-100 text-amber-400"
                : "-rotate-90 scale-0 opacity-0 absolute"
            }`}
          />
          <Moon
            className={`w-4 h-4 transition-all duration-300 ${
              isDark
                ? "rotate-90 scale-0 opacity-0 absolute"
                : "rotate-0 scale-100 opacity-100 text-slate-600"
            }`}
          />
        </div>
        {showLabel && (
          <span className="text-xs font-semibold select-none">
            {isDark ? "Dark" : "Light"}
          </span>
        )}
      </button>
    );
  }

  if (variant === "icon") {
    return (
      <button
        onClick={toggleTheme}
        type="button"
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className={`rounded-xl border transition-all duration-300 cursor-pointer flex items-center justify-center shrink-0 ${
          isDark
            ? "bg-slate-800/80 hover:bg-slate-750 text-amber-300 border-slate-700 hover:text-amber-200"
            : "bg-slate-100 hover:bg-slate-200/90 text-slate-600 border-slate-200 hover:text-slate-900"
        } ${className || "p-2"}`}
      >
        <div className="relative w-4 h-4 flex items-center justify-center">
          <Sun
            className={`w-4 h-4 transition-all duration-300 ${
              isDark
                ? "rotate-0 scale-100 opacity-100 text-amber-400"
                : "-rotate-90 scale-0 opacity-0 absolute"
            }`}
          />
          <Moon
            className={`w-4 h-4 transition-all duration-300 ${
              isDark
                ? "rotate-90 scale-0 opacity-0 absolute"
                : "rotate-0 scale-100 opacity-100 text-slate-600"
            }`}
          />
        </div>
      </button>
    );
  }

  // Default "header" pill toggle
  return (
    <button
      onClick={toggleTheme}
      type="button"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`group flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all duration-300 cursor-pointer ${
        isDark
          ? "bg-slate-850 hover:bg-slate-800 border-slate-700/80 text-slate-200 shadow-xs hover:border-slate-600"
          : "bg-white hover:bg-slate-100/90 border-slate-200/90 text-slate-700 shadow-xs hover:border-slate-300"
      } ${className}`}
    >
      <div className="relative w-4 h-4 flex items-center justify-center">
        <Sun
          className={`w-4 h-4 transition-all duration-300 ${
            isDark
              ? "rotate-0 scale-100 opacity-100 text-amber-400"
              : "-rotate-90 scale-0 opacity-0 absolute"
          }`}
        />
        <Moon
          className={`w-4 h-4 transition-all duration-300 ${
            isDark
              ? "rotate-90 scale-0 opacity-0 absolute"
              : "rotate-0 scale-100 opacity-100 text-indigo-600"
          }`}
        />
      </div>
      <span className="text-[11px] font-semibold select-none hidden sm:inline">
        {isDark ? "Dark Mode" : "Light Mode"}
      </span>
    </button>
  );
}

