"use client";

import { LeadStatus } from "./MapSignalCard";

type MapMarkerPinProps = {
  status: LeadStatus;
  isActive: boolean;
};

const markerColors: Record<LeadStatus, string> = {
  newly_opened: "bg-[#22c55e]",
  opening_soon: "bg-[#f59e0b]",
  in_planning: "bg-[#3b82f6]",
};

const pulseColors: Record<LeadStatus, string> = {
  newly_opened: "bg-[#4ade80]",
  opening_soon: "bg-[#fbbf24]",
  in_planning: "bg-[#60a5fa]",
};

export function MapMarkerPin({ status, isActive }: MapMarkerPinProps) {
  const baseColor = markerColors[status];
  const pulseColor = pulseColors[status];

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
