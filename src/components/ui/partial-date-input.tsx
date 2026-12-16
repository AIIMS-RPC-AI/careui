/**
 * @name partial-date-input
 * @description Date at the precision actually known: a full date, month and year, or year only (onset, past history). Emits ISO strings ("2024-05-14", "2024-05", "2024"), never an invented day. An optional selector after the field lets the user choose the precision.
 * @dependencies date-fns
 * @registryDependencies segmented-input date-picker toggle-group
 * @type registry:ui
 */
"use client";

import * as React from "react";
import { format } from "date-fns";

import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { SegmentedInput, type Segment } from "@/components/ui/segmented-input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

type PartialDatePrecision = "day" | "month" | "year";

const PATTERNS: Record<PartialDatePrecision, RegExp> = {
  day: /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/,
  month: /^\d{4}-(0[1-9]|1[0-2])$/,
  year: /^\d{4}$/,
};
const LABELS: Record<PartialDatePrecision, string> = {
  day: "Date",
  month: "Month",
  year: "Year",
};

type PartialDateInputProps = {
  /** "YYYY-MM-DD", "YYYY-MM" or "YYYY". */
  value?: string;
  onValueChange?: (value: string | undefined) => void;
  /** Precision without a selector. Default "month". */
  precision?: PartialDatePrecision;
  /** Precisions offered by a selector after the field, e.g. ["day", "month", "year"]. */
  precisions?: readonly PartialDatePrecision[];
  /** Inclusive year bounds for typed years. Default 1900 to the current year + 25. */
  fromYear?: number;
  toYear?: number;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
};

const precisionOf = (value: string | undefined) =>
  (Object.keys(PATTERNS) as PartialDatePrecision[]).find((p) =>
    PATTERNS[p].test(value ?? "")
  );

/** Coarser keeps what is known (2024-05-14 → 2024-05 → 2024); finer clears. */
function narrow(value: string | undefined, to: PartialDatePrecision) {
  const length = { day: 10, month: 7, year: 4 }[to];
  return value && value.length >= length ? value.slice(0, length) : undefined;
}

function PartialDateInput({
  value,
  onValueChange,
  precision: fixed = "month",
  precisions,
  fromYear,
  toYear,
  disabled,
  className,
  id,
  "aria-label": ariaLabel,
}: PartialDateInputProps) {
  const isControlled = value !== undefined || onValueChange !== undefined;
  const [internal, setInternal] = React.useState(value);
  const current = isControlled ? value : internal;
  const offered = precisions?.length ? precisions : [fixed];
  const [chosen, setChosen] = React.useState(offered[0]);
  const stored = precisionOf(current);
  // Follow a stored value's precision (reloads, drafts), so clearing it
  // mid-edit keeps the same field rather than falling back to the first.
  if (stored && offered.includes(stored) && stored !== chosen)
    setChosen(stored);
  const precision = stored && offered.includes(stored) ? stored : chosen;

  const emit = (next: string | undefined) => {
    if (!isControlled) setInternal(next);
    onValueChange?.(next);
  };

  const choose = (next: PartialDatePrecision) => {
    setChosen(next);
    if (current !== undefined && next !== precision)
      emit(narrow(current, next));
  };

  const thisYear = new Date().getFullYear();
  const year: Segment = {
    label: "year",
    placeholder: "YYYY",
    min: fromYear ?? 1900,
    max: toYear ?? thisYear + 25,
  };
  const month: Segment = {
    label: "month",
    placeholder: "MM",
    min: 1,
    max: 12,
    separator: "/",
  };
  const parts =
    precision === "year"
      ? current?.match(/^(\d{4})$/)?.slice(1)
      : current
          ?.match(/^(\d{4})-(\d{2})$/)
          ?.slice(1)
          .reverse();

  const field =
    precision === "day" ? (
      <DatePicker
        id={id}
        aria-label={ariaLabel}
        value={
          current && PATTERNS.day.test(current)
            ? new Date(`${current}T00:00:00`)
            : undefined
        }
        onValueChange={(date) =>
          emit(date ? format(date, "yyyy-MM-dd") : undefined)
        }
        captionLayout="dropdown"
        disabled={disabled}
        className={cn("w-auto", className)}
      />
    ) : (
      // Fresh segments per layout: the engine's active index belongs to one.
      <div className={cn(precision === "year" ? "w-28" : "w-36", className)}>
        <SegmentedInput
          key={precision}
          segments={precision === "year" ? [year] : [month, year]}
          value={parts}
          onValueChange={(p) =>
            emit(
              p ? (precision === "year" ? p[0] : `${p[1]}-${p[0]}`) : undefined
            )
          }
          shortcut={() => {
            const d = new Date();
            const y = String(d.getFullYear());
            return precision === "year"
              ? [y]
              : [String(d.getMonth() + 1).padStart(2, "0"), y];
          }}
          shortcutHint={
            precision === "year" ? "T for this year" : "T for this month"
          }
          name={precision === "year" ? "year" : "month and year"}
          id={id}
          aria-label={ariaLabel}
          disabled={disabled}
        />
      </div>
    );

  if (offered.length < 2) return field;

  return (
    <div
      data-slot="partial-date-input"
      className="flex flex-wrap items-center gap-2"
    >
      {field}
      <ToggleGroup
        value={[precision]}
        onValueChange={(values) => {
          const next = offered.find((p) => p === values[0]);
          if (next) choose(next);
        }}
        aria-label="Date precision"
        size="sm"
        variant="outline"
        disabled={disabled}
      >
        {offered.map((p) => (
          <ToggleGroupItem key={p} value={p}>
            {LABELS[p]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export { PartialDateInput };
export type { PartialDateInputProps, PartialDatePrecision };
