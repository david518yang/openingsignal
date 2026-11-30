"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  OPERATOR_TYPE_CHOICES,
  SERVICE_STYLE_CHOICES,
  TIMING_CHOICES,
  choicesForOperatorTypes,
  isMissingColumnError,
  normalizeLeadTiming,
  normalizeServiceStyles,
  operatorTypesForChoices,
  type ChoiceOption,
} from "@/lib/lead-preferences";

function ChoiceChips({
  legend,
  options,
  selected,
  onToggle,
  disabled,
}: {
  legend: string;
  options: ChoiceOption[];
  selected: string[];
  onToggle: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-slate-500">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = selected.includes(option.id);

          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => onToggle(option.id)}
              title={option.description}
              className={[
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50",
                on
                  ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
              ].join(" ")}
            >
              {on && <Check className="h-3 w-3" aria-hidden="true" />}
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((value) => value !== id) : [...list, id];
}

/**
 * Settings: which openings, formats and stages the user sells into. The same
 * controls and stored values as the onboarding survey, so the team can match
 * newsletter leads to what this user sells. Hidden until the profile columns
 * exist (newsletter-readiness migration).
 */
export default function LeadPreferencesSection({ userId }: { userId: string }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [openings, setOpenings] = useState<string[]>([]);
  const [formats, setFormats] = useState<string[]>([]);
  const [timings, setTimings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();

    if (!supabase) return;
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("operator_types_wanted, service_styles_wanted, lead_timing")
        .eq("user_id", userId)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setAvailable(isMissingColumnError(error) ? false : null);

        return;
      }

      setOpenings(choicesForOperatorTypes(data?.operator_types_wanted));
      setFormats(normalizeServiceStyles(data?.service_styles_wanted));
      setTimings(normalizeLeadTiming(data?.lead_timing));
      setAvailable(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!available) return null;

  const save = async () => {
    const supabase = getSupabaseClient();

    if (!supabase) return;
    setSaving(true);
    setStatus(null);

    const { error } = await supabase
      .from("profiles")
      .update({
        operator_types_wanted: operatorTypesForChoices(openings),
        service_styles_wanted: normalizeServiceStyles(formats),
        lead_timing: normalizeLeadTiming(timings),
      })
      .eq("user_id", userId);

    setSaving(false);
    setStatus(
      error
        ? { tone: "error", text: "Could not save your lead preferences. Please try again." }
        : { tone: "ok", text: "Saved. Your next newsletter will follow these." },
    );
  };

  return (
    <section aria-labelledby="lead-preferences-heading" className="space-y-4 py-6">
      <div>
        <h2 id="lead-preferences-heading" className="font-semibold">
          Leads you sell into
        </h2>
        <p className="mt-1 text-slate-500">
          We use these to pick the openings in your newsletter.
        </p>
      </div>
      <ChoiceChips
        legend="Which openings do you sell into?"
        options={OPERATOR_TYPE_CHOICES}
        selected={openings}
        onToggle={(id) => setOpenings((list) => toggle(list, id))}
        disabled={saving}
      />
      <ChoiceChips
        legend="Which formats?"
        options={SERVICE_STYLE_CHOICES}
        selected={formats}
        onToggle={(id) => setFormats((list) => toggle(list, id))}
        disabled={saving}
      />
      <ChoiceChips
        legend="When do you want to catch leads?"
        options={TIMING_CHOICES}
        selected={timings}
        onToggle={(id) => setTimings((list) => toggle(list, id))}
        disabled={saving}
      />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="sm"
          onClick={() => void save()}
          disabled={saving || openings.length === 0 || timings.length === 0}
        >
          {saving ? "Saving..." : "Save lead preferences"}
        </Button>
        {status && (
          <p
            role={status.tone === "error" ? "alert" : "status"}
            className={status.tone === "error" ? "text-red-700" : "text-emerald-700"}
          >
            {status.text}
          </p>
        )}
      </div>
    </section>
  );
}
