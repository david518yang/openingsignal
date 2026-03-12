"use client";

import { useState } from "react";
import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { Sparkles } from "lucide-react";
import { formatSnakeCaseLabel } from "./helpers";

interface AiAnalysisSectionProps {
  restaurant: Restaurant;
}

function ExpandableText({ text }: { text: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const maxChars = 150;
  const needsTruncation = text.length > maxChars;

  const getTruncatedText = () => {
    if (!needsTruncation) return text;
    const truncated = text.slice(0, maxChars);
    const lastSpace = truncated.lastIndexOf(" ");
    return lastSpace > maxChars * 0.6 ? truncated.slice(0, lastSpace) : truncated;
  };

  return (
    <span className="text-gray-600">
      {isExpanded ? text : getTruncatedText()}
      {needsTruncation && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-blue-500 hover:text-blue-600 ml-0.5"
        >
          {isExpanded ? " show less" : "... read more"}
        </button>
      )}
    </span>
  );
}

export function AiAnalysisSection({ restaurant }: AiAnalysisSectionProps) {
  const leadAnalysis = restaurant.lead_analysis_json as any;
  const industryOpportunities = restaurant.industry_opportunities_json as any;

  if (!leadAnalysis && !industryOpportunities) return null;

  const leadNotableFlags = Array.isArray(leadAnalysis?.notable_flags)
    ? leadAnalysis.notable_flags
    : [];
  const opportunities = Array.isArray(industryOpportunities?.opportunities)
    ? industryOpportunities.opportunities
    : [];
  const totalOpportunities = opportunities.length;

  // Build a compact set of tags — max 5, each covering a different aspect
  const tags: Array<{ label: string; className: string; title?: string }> = [];

  if (leadAnalysis?.development_stage) {
    tags.push({
      label: formatSnakeCaseLabel(leadAnalysis.development_stage) || leadAnalysis.development_stage,
      className: "bg-white/80 text-blue-700 border-blue-200",
    });
  }
  if (leadAnalysis?.establishment_type_label) {
    const label = leadAnalysis.establishment_type_label.length > 24
      ? leadAnalysis.establishment_type_label.slice(0, 23) + "…"
      : leadAnalysis.establishment_type_label;
    tags.push({ label, className: "bg-white/80 text-slate-700 border-slate-200", title: leadAnalysis.establishment_type_label });
  }
  if (leadAnalysis?.investment_level) {
    tags.push({
      label: formatSnakeCaseLabel(leadAnalysis.investment_level) || leadAnalysis.investment_level,
      className: "bg-white/80 text-emerald-700 border-emerald-200",
    });
  }
  if (totalOpportunities > 0) {
    tags.push({
      label: `${totalOpportunities} POS Opp${totalOpportunities > 1 ? "s" : ""}`,
      className: "bg-emerald-100/80 text-emerald-700 border-emerald-200",
    });
  }
  // Notable flags — pick at most 1
  if (leadNotableFlags.length > 0) {
    const flagText = leadNotableFlags[0].includes("_")
      ? formatSnakeCaseLabel(leadNotableFlags[0]) || leadNotableFlags[0]
      : leadNotableFlags[0];
    tags.push({
      label: flagText,
      className: "bg-amber-50 text-amber-800 border-amber-200",
      title: leadNotableFlags.length > 1 ? `+${leadNotableFlags.length - 1} more` : undefined,
    });
  }

  const displayTags = tags.slice(0, 5);

  return (
    <div className="px-3 md:px-4">
      {leadAnalysis && (
        <div className="rounded-lg border border-indigo-100 bg-gradient-to-r from-indigo-50/50 to-violet-50/50 p-3">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span className="text-xs font-semibold text-indigo-700">
              Lead Analysis
            </span>
          </div>

          {displayTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mb-2">
              {displayTags.map((tag, idx) => (
                <Badge
                  key={idx}
                  variant="outline"
                  className={cn("text-[11px] h-5", tag.className)}
                  title={tag.title}
                >
                  {tag.label}
                </Badge>
              ))}
            </div>
          )}

          {leadAnalysis.brief && (
            <p className="text-xs leading-relaxed">
              <ExpandableText text={leadAnalysis.brief} />
            </p>
          )}
        </div>
      )}
    </div>
  );
}
