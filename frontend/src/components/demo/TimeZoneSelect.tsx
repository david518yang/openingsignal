"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { Select, SelectContent } from "@/components/ui/select";
import { formatTime } from "@/lib/demo-booking/schedule";
import {
  DEMO_TIME_ZONES,
  parseDemoTimeZone,
  zoneAbbreviation,
  type DemoTimeZone,
} from "@/lib/demo-booking/time-zones";
import { cn } from "@/lib/utils";
import { demoFont } from "./font";

interface TimeZoneSelectProps {
  value: DemoTimeZone;
  onChange: (zone: DemoTimeZone) => void;
  now: Date;
}

export default function TimeZoneSelect({ value, onChange, now }: TimeZoneSelectProps) {
  const handleChange = (next: string) => {
    const zone = parseDemoTimeZone(next);

    if (zone) onChange(zone);
  };

  return (
    <Select value={value} onValueChange={handleChange}>
      <SelectPrimitive.Trigger
        aria-label="Time zone"
        className="group -mr-2.5 inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-[#4e584f] transition-colors hover:bg-[#f3ede2] hover:text-[#17211c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] data-[state=open]:bg-[#f3ede2] data-[state=open]:text-[#17211c]"
      >
        {zoneAbbreviation(value, now)}
        <ChevronDown
          aria-hidden
          className="h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </SelectPrimitive.Trigger>
      <SelectContent
        align="end"
        sideOffset={4}
        className={cn(
          demoFont.className,
          "w-[17.5rem] rounded-2xl border-[#e2d8ca] bg-[#fffdf8] text-[#17211c] shadow-[0_18px_46px_rgba(36,42,38,0.18)]",
        )}
      >
        {DEMO_TIME_ZONES.map((zone) => (
          <SelectPrimitive.Item
            key={zone.id}
            value={zone.id}
            className="flex h-10 cursor-pointer select-none items-center gap-3 rounded-[0.7rem] px-3 text-sm outline-none data-[highlighted]:bg-[#eaf1e9] data-[state=checked]:font-semibold"
          >
            <SelectPrimitive.ItemText>{zone.label}</SelectPrimitive.ItemText>
            <span className="text-[13px] font-normal text-[#6b7268]">
              {zoneAbbreviation(zone.id, now)}
            </span>
            <span className="ml-auto text-[13px] font-normal tabular-nums text-[#6b7268]">
              {formatTime(now, zone.id)}
            </span>
            <span className="w-4 text-[#047857]">
              <SelectPrimitive.ItemIndicator>
                <Check aria-hidden className="h-4 w-4" />
              </SelectPrimitive.ItemIndicator>
            </span>
          </SelectPrimitive.Item>
        ))}
      </SelectContent>
    </Select>
  );
}
