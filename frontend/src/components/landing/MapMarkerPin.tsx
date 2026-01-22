"use client";

import { SignalType, signalConfig } from "./MapSignalCard";

type MapMarkerPinProps = {
  signalType: SignalType;
  isActive: boolean;
};

const markerColors: Record<SignalType, string> = {
  permit: "bg-amber-500",
  sos: "bg-slate-500",
  instagram: "bg-pink-500",
  yelp: "bg-[#d32323]",
  abc: "bg-purple-500",
  health: "bg-emerald-500",
};

const pulseColors: Record<SignalType, string> = {
  permit: "bg-amber-400",
  sos: "bg-slate-400",
  instagram: "bg-pink-400",
  yelp: "bg-[#e84545]",
  abc: "bg-purple-400",
  health: "bg-emerald-400",
};

export function MapMarkerPin({ signalType, isActive }: MapMarkerPinProps) {
  const baseColor = markerColors[signalType];
  const pulseColor = pulseColors[signalType];

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer pulse ring - only when active */}
      {isActive && (
        <div
          className={`absolute w-8 h-8 rounded-full ${pulseColor} animate-marker-ping`}
        />
      )}

      {/* Inner glow effect - only when active */}
      {isActive && (
        <div
          className={`absolute w-5 h-5 rounded-full ${pulseColor} opacity-40 blur-sm`}
        />
      )}

      {/* Main marker dot */}
      <div
        className={`relative w-3 h-3 rounded-full ${baseColor} border-2 border-white shadow-lg transition-transform duration-300 ${
          isActive ? "scale-150" : "scale-100"
        }`}
        style={{
          boxShadow: isActive
            ? "0 2px 8px rgba(0, 0, 0, 0.3), 0 0 0 2px rgba(255, 255, 255, 0.8)"
            : "0 1px 4px rgba(0, 0, 0, 0.2)"
        }}
      />
    </div>
  );
}

export default MapMarkerPin;
