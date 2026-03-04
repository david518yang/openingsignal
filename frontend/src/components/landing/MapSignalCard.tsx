"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import {
  Building2,
  Wine,
  ClipboardCheck,
  Heart,
  MessageCircle,
  LucideIcon,
} from "lucide-react";

export type SignalType = "permit" | "sos" | "instagram" | "yelp" | "abc" | "health";

export type MapSignal = {
  type: SignalType;
  data: string;
  detail?: string;
  date: string;
};

export type MapRestaurant = {
  id: string;
  name: string;
  concept: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  neighborhood: string;
  address: string;
  openingDate?: string;
  primarySignal: MapSignal;
  signalTone?: "good" | "warn" | "bad";
  // Instagram-specific
  handle?: string;
  postText?: string;
  likes?: number;
  comments?: number;
  // SOS-specific
  entityName?: string;
  // Permit-specific
  constructionCost?: string;
};

type SignalConfig = {
  icon?: LucideIcon;
  iconSrc?: string;  // for custom image icons
  iconInvert?: boolean;  // whether to invert icon to white
  iconSize?: string;  // custom icon size class
  label: string;
  iconBg: string;
};

const signalConfig: Record<SignalType, SignalConfig> = {
  permit: { iconSrc: "/icons/tools-icon.png", iconInvert: true, label: "Building Permit", iconBg: "bg-amber-500" },
  sos: { icon: Building2, label: "Secretary of State", iconBg: "bg-slate-500" },
  instagram: { iconSrc: "/icons/Instagram_icon.png", label: "Instagram", iconBg: "bg-pink-500" },
  yelp: { iconSrc: "/icons/yelp_icon.svg", iconSize: "w-3.5 h-3.5", label: "Yelp", iconBg: "bg-[#d32323]" },
  abc: { icon: Wine, label: "Alcohol License", iconBg: "bg-indigo-500" },
  health: { icon: ClipboardCheck, label: "Health Dept", iconBg: "bg-emerald-500" },
};

type MapSignalCardProps = {
  restaurant: MapRestaurant;
};

function InstagramCard({ restaurant }: MapSignalCardProps) {
  return (
    <>
      <div className="px-1 pt-0.5 pb-0.5 sm:px-1.5 sm:pt-1">
        <p className="font-semibold text-slate-900 text-[10px] sm:text-[11px]">{restaurant.name}</p>
        <p className="hidden sm:block text-pink-500 text-[8px] sm:text-[9px] leading-tight">@{restaurant.handle}</p>
        <p className="text-slate-700 text-[8px] sm:text-[10px] italic leading-tight line-clamp-1 sm:line-clamp-none">
          &ldquo;{restaurant.postText}&rdquo;
        </p>
        <div className="hidden sm:flex items-center gap-2 text-slate-400 text-[8px] sm:text-[9px]">
          <span className="flex items-center gap-0.5"><Heart className="w-2.5 h-2.5" />{restaurant.likes?.toLocaleString()}</span>
          <span className="flex items-center gap-0.5"><MessageCircle className="w-2.5 h-2.5" />{restaurant.comments}</span>
        </div>
      </div>
      <div className="px-1 py-0.5 sm:px-1.5 sm:py-1 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <span className="text-slate-400 text-[8px] sm:text-[9px]">{restaurant.primarySignal.date}</span>
        <span className="hidden sm:inline text-emerald-600 text-[8px] sm:text-[9px] font-medium">{restaurant.openingDate}</span>
      </div>
    </>
  );
}

function PermitCard({ restaurant }: MapSignalCardProps) {
  return (
    <>
      <div className="px-1 pt-0.5 pb-0.5 sm:px-1.5 sm:pt-1">
        <p className="font-semibold text-slate-900 text-[10px] sm:text-[11px] leading-tight">{restaurant.name}</p>
        <p className="hidden sm:block text-slate-400 text-[8px] sm:text-[9px]">{restaurant.address}</p>
        <div className="flex items-center justify-between mt-0.5">
          <span className="hidden sm:inline text-slate-700 text-[9px] sm:text-[10px]">{restaurant.primarySignal.data}</span>
          {restaurant.constructionCost && <span className="text-amber-600 text-[8px] sm:text-[10px] font-medium">{restaurant.constructionCost}</span>}
        </div>
      </div>
      <div className="px-1 py-0.5 sm:px-1.5 sm:py-1 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <span className="text-slate-400 text-[8px] sm:text-[9px]">{restaurant.primarySignal.date}</span>
        <span className="hidden sm:inline text-emerald-600 text-[8px] sm:text-[9px] font-medium">{restaurant.openingDate}</span>
      </div>
    </>
  );
}

function SosCard({ restaurant }: MapSignalCardProps) {
  return (
    <>
      <div className="px-1 pt-0.5 pb-0.5 sm:px-1.5 sm:pt-1">
        <p className="text-slate-400 text-[7px] sm:text-[9px] uppercase tracking-wide">{restaurant.primarySignal.data}</p>
        <p className="font-semibold text-slate-900 text-[10px] sm:text-[11px] leading-tight">{restaurant.entityName || restaurant.name}</p>
        <p className="hidden sm:block text-slate-400 text-[8px] sm:text-[9px]">{restaurant.address}</p>
      </div>
      <div className="px-1 py-0.5 sm:px-1.5 sm:py-1 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <span className="text-slate-400 text-[8px] sm:text-[9px]">{restaurant.primarySignal.date}</span>
        <span className="hidden sm:inline text-emerald-600 text-[8px] sm:text-[9px] font-medium">{restaurant.openingDate}</span>
      </div>
    </>
  );
}

function YelpCard({ restaurant }: MapSignalCardProps) {
  return (
    <>
      <div className="px-1 pt-0.5 pb-0.5 sm:px-1.5 sm:pt-1">
        <p className="font-semibold text-slate-900 text-[10px] sm:text-[11px]">{restaurant.name}</p>
        <p className="hidden sm:block text-slate-500 text-[9px] sm:text-[10px]">{restaurant.concept}</p>
        <p className="text-orange-500 text-[8px] sm:text-[10px] font-medium mt-0.5">Coming Soon</p>
      </div>
      <div className="px-1 py-0.5 sm:px-1.5 sm:py-1 bg-slate-50 border-t border-slate-100">
        <span className="text-slate-400 text-[8px] sm:text-[9px]">{restaurant.primarySignal.date}</span>
      </div>
    </>
  );
}

function AbcCard({ restaurant }: MapSignalCardProps) {
  return (
    <>
      <div className="px-1 pt-0.5 pb-0.5 sm:px-1.5 sm:pt-1">
        <p className="font-semibold text-slate-900 text-[10px] sm:text-[11px] leading-tight">{restaurant.name}</p>
        <p className="text-slate-700 text-[8px] sm:text-[10px] mt-0.5">{restaurant.primarySignal.data}</p>
        <p className="hidden sm:block text-slate-400 text-[8px] sm:text-[9px]">{restaurant.primarySignal.detail}</p>
      </div>
      <div className="px-1 py-0.5 sm:px-1.5 sm:py-1 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <span className="text-slate-400 text-[8px] sm:text-[9px]">{restaurant.primarySignal.date}</span>
        <span className="hidden sm:inline text-emerald-600 text-[8px] sm:text-[9px] font-medium">{restaurant.openingDate}</span>
      </div>
    </>
  );
}

function HealthCard({ restaurant }: MapSignalCardProps) {
  return (
    <>
      <div className="px-1 pt-0.5 pb-0.5 sm:px-1.5 sm:pt-1">
        <p className="font-semibold text-slate-900 text-[10px] sm:text-[11px] leading-tight">{restaurant.name}</p>
        <p className="hidden sm:block text-slate-500 text-[8px] sm:text-[9px]">{restaurant.primarySignal.date}</p>
        <div className="flex items-center justify-between mt-0.5">
          <span className="hidden sm:inline text-emerald-600 text-[9px] sm:text-[10px] font-medium">{restaurant.primarySignal.data}</span>
          {restaurant.primarySignal.detail && (
            <span className="flex items-center gap-0.5 text-[8px] sm:text-[10px]">
              <span className="text-slate-600">Grade</span>
              <span className="bg-emerald-500 text-white font-bold px-1 py-0.5 sm:px-1.5 rounded-sm text-[7px] sm:text-[9px] leading-none inline-flex items-center justify-center min-w-[14px] sm:min-w-[16px]">{restaurant.primarySignal.detail}</span>
            </span>
          )}
        </div>
      </div>
      <div className="px-1 py-0.5 sm:px-1.5 sm:py-1 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <span className="hidden sm:inline text-emerald-600 text-[8px] sm:text-[9px] font-medium">{restaurant.openingDate}</span>
      </div>
    </>
  );
}

export function MapSignalCard({ restaurant }: MapSignalCardProps) {
  const config = signalConfig[restaurant.primarySignal.type];

  const renderContent = () => {
    switch (restaurant.primarySignal.type) {
      case "instagram": return <InstagramCard restaurant={restaurant} />;
      case "permit": return <PermitCard restaurant={restaurant} />;
      case "sos": return <SosCard restaurant={restaurant} />;
      case "yelp": return <YelpCard restaurant={restaurant} />;
      case "abc": return <AbcCard restaurant={restaurant} />;
      case "health": return <HealthCard restaurant={restaurant} />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.96 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="relative w-[100px] sm:w-[180px] rounded-lg border border-slate-200 bg-white shadow-lg shadow-black/10 overflow-hidden text-left"
    >
      {/* Compact header */}
      <div className={`px-1 py-0.5 sm:px-1.5 ${config.iconBg} flex items-center gap-1`}>
        {config.iconSrc ? (
          <Image
            src={config.iconSrc}
            alt=""
            width={10}
            height={10}
            className={`${config.iconSize ?? "w-2 h-2 sm:w-2.5 sm:h-2.5"} ${config.iconInvert ? "brightness-0 invert" : ""}`}
            aria-hidden="true"
          />
        ) : config.icon ? (
          <config.icon className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-white" />
        ) : null}
        <span className="text-[6px] sm:text-[8px] font-semibold text-white uppercase tracking-wide">
          {config.label}
        </span>
      </div>

      {renderContent()}

      {/* Triangle pointer */}
      <div className="absolute bottom-[-5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-r border-b border-slate-200 bg-white" />
    </motion.div>
  );
}

export { signalConfig };
export default MapSignalCard;
