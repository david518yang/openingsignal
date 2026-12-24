"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type DemoDetails = { name: string; email: string; territory: string; website: string };

export type DemoFieldErrors = { name?: string; email?: string; territory?: string };

type FieldName = keyof DemoFieldErrors;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELDS: { name: FieldName; label: string; type: string; autoComplete: string; placeholder?: string }[] = [
  { name: "name", label: "Name", type: "text", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  {
    name: "territory",
    label: "Territory",
    type: "text",
    autoComplete: "off",
    placeholder: "City/ZIP Codes",
  },
];

function validate(details: DemoDetails): DemoFieldErrors {
  const errors: DemoFieldErrors = {};

  if (!details.name.trim()) errors.name = "Enter your name.";

  if (!EMAIL_PATTERN.test(details.email.trim())) errors.email = "Enter an email like name@company.com.";

  if (!details.territory.trim()) errors.territory = "Enter a city or ZIP code.";

  return errors;
}

interface DemoDetailsFormProps {
  details: DemoDetails;
  onChange: (details: DemoDetails) => void;
  onSubmit: () => void;
  isScheduling: boolean;
  serverErrors: DemoFieldErrors;
  message: string | null;
}

export default function DemoDetailsForm({
  details,
  onChange,
  onSubmit,
  isScheduling,
  serverErrors,
  message,
}: DemoDetailsFormProps) {
  const [localErrors, setLocalErrors] = useState<DemoFieldErrors>({});
  const errors = { ...serverErrors, ...localErrors };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isScheduling) return;

    const found = validate(details);
    const firstInvalid = FIELDS.find((field) => found[field.name]);
    setLocalErrors(found);

    if (firstInvalid) {
      event.currentTarget.querySelector<HTMLInputElement>(`#demo-${firstInvalid.name}`)?.focus();

      return;
    }

    onSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="grid gap-3">
      {FIELDS.map((field, index) => {
        const id = `demo-${field.name}`;
        const error = errors[field.name];

        return (
          <div key={field.name} className="grid grid-cols-[max-content_1fr] items-center gap-x-3 gap-y-1.5">
            <label htmlFor={id} className="w-[3.875rem] text-right text-sm font-medium text-[#17211c]">
              {field.label}
            </label>
            <input
              id={id}
              type={field.type}
              autoComplete={field.autoComplete}
              autoFocus={index === 0}
              placeholder={field.placeholder}
              readOnly={isScheduling}
              value={details[field.name]}
              onChange={(event) => {
                onChange({ ...details, [field.name]: event.target.value });
                setLocalErrors((current) => ({ ...current, [field.name]: undefined }));
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              className={cn(
                "h-[3.25rem] w-full min-w-0 rounded-xl border bg-white px-4 text-left text-base text-[#17211c] transition-[border-color,box-shadow] placeholder:text-[#7d7a6f] focus:outline-none focus:ring-[3px] sm:text-base",
                error
                  ? "border-[#b42318] focus:ring-[#b42318]/15"
                  : "border-[#ded7ca] hover:border-[#c9c0b0] focus:border-[#047857] focus:ring-[#047857]/15",
              )}
            />
            {error ? (
              <p id={`${id}-error`} className="col-start-2 text-[13px] text-[#b42318]">
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={details.website}
        onChange={(event) => onChange({ ...details, website: event.target.value })}
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />
      <button
        type="submit"
        aria-disabled={isScheduling}
        className={cn(
          "group mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#047857] text-[15px] font-semibold text-[#fffdf8] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf8]",
          isScheduling ? "cursor-progress bg-[#065f46]" : "hover:bg-[#065f46] active:scale-[0.99]",
        )}
      >
        <span aria-live="polite">{isScheduling ? "Scheduling" : "Book meeting"}</span>
        <span className="relative h-[18px] w-[18px]" aria-hidden>
          <ArrowRight
            size={18}
            className={cn(
              "absolute inset-0 transition-[transform,opacity] duration-200 group-hover:translate-x-0.5",
              isScheduling && "translate-x-2 opacity-0 group-hover:translate-x-2",
            )}
          />
          {/* The fade sits on a wrapper: duration-* also sets the speed of an animation on the same element. */}
          <span className={cn("absolute inset-0 transition-opacity duration-200", isScheduling ? "opacity-100" : "opacity-0")}>
            <Loader2 size={18} className="animate-[spin_1.2s_linear_infinite]" />
          </span>
        </span>
      </button>
      {message ? (
        <p role="alert" className="text-[13px] leading-relaxed text-[#b42318]">
          {message}
        </p>
      ) : null}
    </form>
  );
}
