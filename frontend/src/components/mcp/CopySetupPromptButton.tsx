"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);

    return true;
  } catch {
    return false;
  }
}

/** Quiet button that copies the agent setup prompt to the clipboard. */
export default function CopySetupPromptButton({ prompt }: { prompt: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = async () => {
    const ok = await writeClipboard(prompt);

    setState(ok ? "copied" : "failed");

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);

    timerRef.current = window.setTimeout(() => setState("idle"), 2000);
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#ded7ca] bg-[#fffdf8] px-3.5 text-sm font-medium text-[#17211c] transition-colors hover:bg-[#efe9de] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40"
    >
      {state === "copied" ? (
        <Check className="h-4 w-4 text-[#047857]" aria-hidden="true" />
      ) : (
        <Copy className="h-4 w-4 text-[#4e584f]" aria-hidden="true" />
      )}
      <span aria-live="polite">
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? "Copy failed. Use /mcp.txt"
            : "Copy setup prompt for your agent"}
      </span>
    </button>
  );
}
