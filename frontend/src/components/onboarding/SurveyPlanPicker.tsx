"use client";

import { Check } from "lucide-react";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import {
  SELF_SERVE_CHECKOUT_PLANS,
  checkoutPriceLabel,
  type BillingCycle,
  type SelfServeCheckoutTier,
} from "@/lib/checkout-plans";

const PLAN_ORDER: SelfServeCheckoutTier[] = ["pro", "max"];

type SurveyPlanPickerProps = {
  selectedPlan: SelfServeCheckoutTier | null;
  billingCycle: BillingCycle;
  onSelectPlan: (plan: SelfServeCheckoutTier) => void;
  onBillingCycleChange: (cycle: BillingCycle) => void;
};

export default function SurveyPlanPicker({
  selectedPlan,
  billingCycle,
  onSelectPlan,
  onBillingCycleChange,
}: SurveyPlanPickerProps) {
  return (
    <div className="grid gap-4">
      <div
        role="tablist"
        aria-label="Billing cadence"
        className="relative mx-auto grid min-w-[178px] grid-cols-2 items-center rounded-full border border-[#d8d0c3] bg-[#f3eee4] p-0.5"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
          style={{
            transform:
              billingCycle === "annual" ? "translateX(100%)" : "translateX(0)",
          }}
        />
        <button
          type="button"
          role="tab"
          aria-selected={billingCycle === "monthly"}
          onClick={() => onBillingCycleChange("monthly")}
          className={`relative z-10 min-h-9 rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
            billingCycle === "monthly"
              ? "text-[#17211c]"
              : "text-[#6b7268] hover:text-[#404941]"
          }`}
        >
          Monthly
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={billingCycle === "annual"}
          onClick={() => onBillingCycleChange("annual")}
          className={`relative z-10 flex min-h-9 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
            billingCycle === "annual"
              ? "text-[#17211c]"
              : "text-[#6b7268] hover:text-[#404941]"
          }`}
        >
          Annual
          <span className="rounded-full bg-[#e8f8f1] px-1.5 py-px text-[9px] font-semibold leading-tight text-[#116548]">
            Save 20%
          </span>
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label="Choose a plan"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {PLAN_ORDER.map((tier) => {
          const plan = SELF_SERVE_CHECKOUT_PLANS[tier];
          const price = checkoutPriceLabel(tier, billingCycle);
          const isSelected = selectedPlan === tier;

          return (
            <button
              key={tier}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectPlan(tier)}
              className={[
                "flex min-h-[11.5rem] flex-col rounded-[0.95rem] border px-4 py-4 text-left transition-[border-color,background-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2",
                "active:scale-[0.98]",
                isSelected
                  ? "border-[#10B981] bg-[#e8f8f1] shadow-[inset_0_0_0_1px_rgba(16,185,129,0.16)]"
                  : "border-[#ded7ca] bg-white hover:border-[#c7bdad] hover:bg-[#fffdf8]",
              ].join(" ")}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className={`text-[0.68rem] font-semibold uppercase tracking-wide ${
                      isSelected ? "text-[#2d765d]" : "text-[#7a7368]"
                    }`}
                  >
                    {plan.kicker}
                  </p>
                  <p
                    className={`mt-1 text-lg font-semibold leading-none ${
                      isSelected ? "text-[#116548]" : "text-[#17211c]"
                    }`}
                  >
                    {plan.name}
                  </p>
                </div>
                <span
                  className={[
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                    isSelected
                      ? "border-[#10B981] bg-[#10B981] text-white"
                      : "border-[#d6cdbc] bg-[#fbf8f2] text-transparent",
                  ].join(" ")}
                  aria-hidden="true"
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </div>

              <div className="mt-4 flex items-end gap-1">
                <span
                  className={`text-[1.85rem] font-semibold leading-none tracking-tight ${
                    isSelected ? "text-[#116548]" : "text-[#17211c]"
                  }`}
                >
                  ${price.monthlyEquivalent}
                </span>
                <span
                  className={`pb-0.5 text-sm font-medium ${
                    isSelected ? "text-[#2d765d]" : "text-[#697267]"
                  }`}
                >
                  /mo
                </span>
              </div>
              <p
                className={`mt-1 text-xs font-medium ${
                  isSelected ? "text-[#2d765d]" : "text-[#747b70]"
                }`}
              >
                {price.billedText}
              </p>

              <p
                className={`mt-3 text-sm font-medium leading-5 ${
                  isSelected ? "text-[#116548]" : "text-[#4f594f]"
                }`}
              >
                {plan.zipCount}
                <span className="mx-1.5 text-[#c4bcae]">·</span>
                {plan.enrichments}
              </p>
              <p
                className={`mt-1 text-xs leading-5 ${
                  isSelected ? "text-[#2d765d]" : "text-[#60675c]"
                }`}
              >
                {plan.description}
              </p>
            </button>
          );
        })}
      </div>

      <p className="text-center text-xs font-medium text-[#7a7368]">
        30-day trial on either plan. Cancel before it ends and you won&apos;t be
        charged.
      </p>
      <p className="text-center text-xs text-[#7a7368]">
        Need seats for a team?{" "}
        <a
          href={CALENDLY_DEMO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#116548] underline decoration-[#116548]/30 underline-offset-4 hover:decoration-[#116548]"
        >
          Talk to sales
        </a>
      </p>
    </div>
  );
}
