/**
 * @name paired-joint-input
 * @description Two numbers that make one reading, typed in one box with a separator, as blood pressure is written: 120 / 80 mmHg. Typing "/" or filling the first part moves to the second.
 * @dependencies none
 * @type registry:ui
 */
"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { InputGroup } from "@/components/ui/input-group";

type PairedJointValue = { first: number | null; second: number | null };

type PairedJointPart = {
  /** Spoken name, e.g. "Systolic". */
  label: string;
  /** Most digits; filling them moves on to the next part. */
  maxDigits?: number;
  /** Outside this range the part is flagged (aria-invalid) but kept. */
  min?: number;
  max?: number;
  placeholder?: string;
  /** Id of this part's input. The first part falls back to `id`. */
  id?: string;
};

type PairedJointInputProps = {
  value?: PairedJointValue;
  onValueChange?: (value: PairedJointValue) => void;
  parts: [PairedJointPart, PairedJointPart];
  separator?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  /** Describes both parts, e.g. the id of an error message. */
  "aria-describedby"?: string;
};

const EMPTY: PairedJointValue = { first: null, second: null };
const digitsOf = (n: number | null) => (n === null ? "" : String(n));

function PairedJointInput({
  value,
  onValueChange,
  parts,
  separator = "/",
  disabled,
  className,
  id,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedby,
}: PairedJointInputProps) {
  const isControlled = value !== undefined || onValueChange !== undefined;
  const [internal, setInternal] = React.useState(value ?? EMPTY);
  const current = isControlled ? (value ?? EMPTY) : internal;
  const firstRef = React.useRef<HTMLInputElement>(null);
  const secondRef = React.useRef<HTMLInputElement>(null);

  const emit = (next: PairedJointValue) => {
    if (!isControlled) setInternal(next);
    onValueChange?.(next);
  };
  const outOfRange = (v: number | null, p: PairedJointPart) =>
    v !== null &&
    ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max));

  const partInput = (which: "first" | "second") => {
    const p = parts[which === "first" ? 0 : 1];
    const v = current[which];
    const maxDigits = p.maxDigits ?? 3;
    return (
      <input
        ref={which === "first" ? firstRef : secondRef}
        id={p.id ?? (which === "first" ? id : undefined)}
        data-slot="input-group-control"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}, ${p.label}` : p.label}
        aria-describedby={ariaDescribedby}
        aria-invalid={outOfRange(v, p) || undefined}
        placeholder={p.placeholder ?? "#".repeat(maxDigits)}
        value={digitsOf(v)}
        size={maxDigits}
        onKeyDown={(e) => {
          if (
            which === "first" &&
            (e.key === "/" || e.key === " " || e.key === separator)
          ) {
            e.preventDefault();
            secondRef.current?.focus();
          }
          if (which === "second" && e.key === "Backspace" && v === null) {
            e.preventDefault();
            firstRef.current?.focus();
          }
        }}
        onChange={(e) => {
          const raw = e.target.value;
          const asNumber = (d: string) => (d === "" ? null : Number(d));
          if (which === "second") {
            const digits = raw.replace(/\D/g, "").slice(0, maxDigits);
            emit({ ...current, second: asNumber(digits) });
            return;
          }
          // The first part hands on whatever follows a separator ("120/80", typed or
          // pasted; soft keyboards send no keydown) or overflows its width ("12080").
          const sep = raw.match(/^(\d*)\D+(.*)$/);
          // A full first part with the second already filled takes no more
          // digits: overflowing would silently overwrite the second.
          if (
            !sep &&
            raw.replace(/\D/g, "").length > maxDigits &&
            current.second !== null
          )
            return;
          const head = (sep ? sep[1] : raw.replace(/\D/g, "")).slice(
            0,
            maxDigits
          );
          const tail = (sep ? sep[2] : raw.replace(/\D/g, "").slice(maxDigits))
            .replace(/\D/g, "")
            .slice(0, parts[1].maxDigits ?? 3);
          const movesOn = head.length === maxDigits || (!!sep && head !== "");
          emit({
            first: asNumber(head),
            second: tail ? asNumber(tail) : current.second,
          });
          if (movesOn) secondRef.current?.focus();
        }}
        className="placeholder:text-placeholder-foreground aria-invalid:text-destructive h-full w-[calc(var(--digits)*1ch+1rem)] min-w-0 border-0 bg-transparent px-2 py-0 text-center text-base tabular-nums shadow-none outline-none focus:ring-0 md:text-sm"
        style={{ "--digits": maxDigits } as React.CSSProperties}
      />
    );
  };

  return (
    <InputGroup
      data-slot="paired-joint-input"
      role="group"
      aria-label={ariaLabel}
      className={cn("w-fit", className)}
    >
      {partInput("first")}
      <span aria-hidden className="text-muted-foreground select-none">
        {separator}
      </span>
      {partInput("second")}
    </InputGroup>
  );
}

export { PairedJointInput };
export type { PairedJointInputProps, PairedJointPart, PairedJointValue };
