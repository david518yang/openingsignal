import { cn } from "@/lib/utils";
import { Image as ImageIcon, Play } from "lucide-react";

interface ScreenshotPlaceholderProps {
  aspectRatio?: string;
  label?: string;
  className?: string;
  variant?: "default" | "subtle" | "bordered";
  showPlayButton?: boolean;
}

export function ScreenshotPlaceholder({
  aspectRatio = "16/9",
  label,
  className,
  variant = "default",
  showPlayButton = false,
}: ScreenshotPlaceholderProps) {
  const baseStyles =
    "relative overflow-hidden rounded-xl flex items-center justify-center";

  const variantStyles = {
    default:
      "bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 border border-slate-200",
    subtle: "bg-slate-50/50 border border-dashed border-slate-300",
    bordered: "bg-white border-2 border-slate-200 shadow-inner",
  };

  const gridPattern = `
    linear-gradient(to right, rgba(148, 163, 184, 0.1) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(148, 163, 184, 0.1) 1px, transparent 1px)
  `;

  return (
    <div
      className={cn(baseStyles, variantStyles[variant], className)}
      style={{
        aspectRatio,
        backgroundImage: gridPattern,
        backgroundSize: "20px 20px",
      }}
    >
      {/* Decorative corner accents */}
      <div className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-slate-300 rounded-tl" />
      <div className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-slate-300 rounded-tr" />
      <div className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-slate-300 rounded-bl" />
      <div className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-slate-300 rounded-br" />

      {/* Center content */}
      {showPlayButton ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/5">
          <div className="w-16 h-16 rounded-full bg-white/90 shadow-lg flex items-center justify-center">
            <Play className="w-6 h-6 text-slate-700 ml-1" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 text-slate-400">
          <div className="w-12 h-12 rounded-full bg-slate-200/50 flex items-center justify-center">
            <ImageIcon className="w-6 h-6" />
          </div>
          {label && (
            <span className="text-xs font-medium tracking-wide uppercase">
              {label}
            </span>
          )}
        </div>
      )}

      {/* Subtle shimmer effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-[shimmer_3s_ease-in-out_infinite]" />
    </div>
  );
}

export default ScreenshotPlaceholder;
