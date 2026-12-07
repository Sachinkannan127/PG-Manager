import React from "react";

export function MovingBackground({ variant = "default" }) {
  // Rising floating particles with staggered animation delays
  const particles = [
    { left: "10%", size: "w-3 h-3", delay: "0s", duration: "14s", bg: "bg-indigo-400/40" },
    { left: "25%", size: "w-2 h-2", delay: "3s", duration: "18s", bg: "bg-purple-400/40" },
    { left: "45%", size: "w-3.5 h-3.5", delay: "6s", duration: "16s", bg: "bg-emerald-400/40" },
    { left: "65%", size: "w-2.5 h-2.5", delay: "2s", duration: "20s", bg: "bg-amber-400/40" },
    { left: "80%", size: "w-3 h-3", delay: "7s", duration: "15s", bg: "bg-indigo-400/40" },
    { left: "92%", size: "w-2 h-2", delay: "4s", duration: "17s", bg: "bg-teal-400/40" },
  ];

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {/* 1. Continuously drifting dot grid */}
      <div className="absolute inset-0 bg-grid-moving opacity-80" />

      {/* 2. Large moving gradient orbs that travel dynamically across the screen */}
      {/* Primary Indigo/Violet traveling orb */}
      <div
        className="absolute top-10 right-10 w-[420px] h-[420px] rounded-full bg-gradient-to-br from-indigo-500/20 via-purple-500/25 to-pink-500/15 blur-2xl animate-orb-1"
      />

      {/* Secondary Emerald/Teal traveling orb */}
      <div
        className="absolute bottom-10 left-10 w-[440px] h-[440px] rounded-full bg-gradient-to-tr from-emerald-400/25 via-teal-500/20 to-cyan-500/15 blur-2xl animate-orb-2"
      />

      {/* Tertiary Sky Blue traveling orb */}
      <div
        className="absolute top-1/3 left-1/4 w-[360px] h-[360px] rounded-full bg-gradient-to-r from-blue-400/20 to-indigo-500/25 blur-2xl animate-orb-3"
      />

      {/* Quaternary Warm Amber traveling orb */}
      <div
        className="absolute bottom-1/4 right-1/4 w-[340px] h-[340px] rounded-full bg-gradient-to-tr from-amber-400/20 to-orange-500/15 blur-2xl animate-orb-4"
      />

      {/* 3. Rising animated glowing particles */}
      {particles.map((p, idx) => (
        <div
          key={idx}
          className={`absolute rounded-full ${p.size} ${p.bg} blur-[1px]`}
          style={{
            left: p.left,
            bottom: "-20px",
            animation: `particle-rise ${p.duration} linear infinite`,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}

