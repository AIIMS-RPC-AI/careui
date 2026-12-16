/**
 * @name segmented-input
 * @description A typed, segment-by-segment numeric input (HH:MM, MM/YYYY and the like). The engine behind Partial Date Input.
 * @dependencies none
 * @type registry:ui
 */
"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

type Segment = {
  /** Spoken name, e.g. "hour". */
  label: string;
  /** Shown while empty; its length is the segment's width, e.g. "HH". */
  placeholder: string;
  min: number;
  max: number;
  /** Text after this segment, e.g. ":" or "/". Omit for the last one. */
  separator?: string;
};

type SegmentedInputProps = {
  segments: readonly Segment[];
  /** Complete parts (zero-padded strings), or undefined when empty. */
  value: readonly string[] | undefined;
  /** Every segment filled: the parts; anything less: undefined. */
  onValueChange: (parts: string[] | undefined) => void;
  /** Parts for the T / N shortcut (today, now). */
  shortcut?: () => string[];
  /** Screen-reader hint after the segment instructions, e.g. "T for now". */
  shortcutHint?: string;
  /** Spoken name of the whole field, e.g. "time". */
  name: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
};

const empty = (n: number) => Array.from({ length: n }, () => "");

/** Start/end character offsets of each segment in the displayed text. */
function offsets(segments: readonly Segment[]) {
  let pos = 0;
  return segments.map((s) => {
    const start = pos;
    pos += s.placeholder.length + (s.separator?.length ?? 0);
    return { start, end: start + s.placeholder.length };
  });
}

function SegmentedInput({
  segments,
  value,
  onValueChange,
  shortcut,
  shortcutHint,
  name,
  disabled,
  className,
  id,
  "aria-label": ariaLabel,
}: SegmentedInputProps) {
  const n = segments.length;
  const hintId = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const announceRef = React.useRef<HTMLSpanElement>(null);
  const pendingRef = React.useRef("");
  const [parts, setParts] = React.useState<string[]>(() =>
    value ? [...value] : empty(n)
  );
  const [active, setActive] = React.useState(0);
  const valueKey = value ? value.join("|") : "";
  const [lastKey, setLastKey] = React.useState(valueKey);
  // Anything typed but not a complete, valid value: flagged, never saved.
  const draft =
    parts.some(Boolean) &&
    parts.some((p, i) => p.length !== segments[i].placeholder.length);

  // Follow the controlled value (render-time sync), but keep a half-typed draft.
  if (valueKey !== lastKey) {
    setLastKey(valueKey);
    if (value) setParts([...value]);
    else if (!draft) setParts(empty(n));
  }

  const spans = offsets(segments);
  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || document.activeElement !== el) return;
    el.setSelectionRange(spans[active].start, spans[active].end);
  });

  const announce = (msg: string) => {
    if (announceRef.current) announceRef.current.textContent = msg;
  };
  const moveTo = (i: number, p: string[] = parts) => {
    pendingRef.current = "";
    setActive(i);
    announce(
      p[i] ? `${segments[i].label}: ${p[i]}` : `Enter ${segments[i].label}`
    );
  };
  const commit = (next: string[]) => {
    setParts(next);
    const done = next.every(
      (p, i) => p.length === segments[i].placeholder.length
    );
    onValueChange(done ? next : undefined);
  };
  const pad = (v: number, i: number) =>
    String(v).padStart(segments[i].placeholder.length, "0");
  /** A typed segment as stored, or undefined (announced) when out of range:
   *  never clamped, which would save a value nobody typed. */
  const accept = (typed: string, i: number) => {
    const num = Number(typed);
    if (num >= segments[i].min && num <= segments[i].max) return pad(num, i);
    announce(`${segments[i].label} ${typed} is out of range`);
    return undefined;
  };
  /** Leaving a segment finishes a half-typed one ("1" in a month is 01). */
  const settle = () => {
    const typed = pendingRef.current;
    if (!typed) return parts;
    pendingRef.current = "";
    const next = [...parts];
    next[active] = accept(typed, active) ?? "";
    commit(next);
    return next;
  };

  // One event can carry several digits (paste, soft keyboards), so walk them
  // locally and apply the result once.
  const typeDigits = (digits: string) => {
    const next = [...parts];
    let at = active;
    let completed = false;
    for (const d of digits) {
      const seg = segments[at];
      const typed = pendingRef.current + d;
      const num = Number(typed);
      // In a two-digit segment, a first digit that cannot start a valid value
      // (7 in an hour) completes it; longer segments (years) wait for every digit.
      const early =
        seg.placeholder.length === 2 &&
        typed.length === 1 &&
        num * 10 > seg.max;
      if (typed.length === seg.placeholder.length || early) {
        const done = accept(typed, at);
        pendingRef.current = "";
        completed = true;
        next[at] = done ?? "";
        if (done === undefined) break;
        announce(`${seg.label}: ${done}`);
        if (at < n - 1) at += 1;
      } else {
        pendingRef.current = typed;
        next[at] = typed;
      }
    }
    if (completed) commit(next);
    else setParts(next);
    if (at !== active) {
      const pending = pendingRef.current;
      moveTo(at, next);
      pendingRef.current = pending;
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const seg = segments[active];
    if (e.key === "Tab") {
      const to = active + (e.shiftKey ? -1 : 1);
      if (to >= 0 && to < n) {
        e.preventDefault();
        moveTo(to, settle());
      }
      return;
    }
    if (/^\d$/.test(e.key)) {
      e.preventDefault();
      typeDigits(e.key);
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const to = active + (e.key === "ArrowLeft" ? -1 : 1);
      if (to >= 0 && to < n) moveTo(to, settle());
      return;
    }
    if (
      seg.separator &&
      seg.separator.trim().includes(e.key) &&
      active < n - 1
    ) {
      e.preventDefault();
      moveTo(active + 1, settle());
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const cur = parts[active] ? Number(parts[active]) : NaN;
      const step = e.key === "ArrowUp" ? 1 : -1;
      const v = Number.isNaN(cur)
        ? step > 0
          ? seg.min
          : seg.max
        : Math.min(seg.max, Math.max(seg.min, cur + step));
      const next = [...parts];
      next[active] = pad(v, active);
      pendingRef.current = "";
      commit(next);
      announce(`${seg.label}: ${next[active]}`);
      return;
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      const next = [...parts];
      next[active] = "";
      pendingRef.current = "";
      commit(next);
      announce(`${seg.label} cleared`);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      pendingRef.current = "";
      commit(empty(n));
      moveTo(0, empty(n));
      announce(`${name} cleared`);
      return;
    }
    if (
      shortcut &&
      (e.key === "t" || e.key === "T" || e.key === "n" || e.key === "N")
    ) {
      e.preventDefault();
      const next = shortcut();
      commit(next);
      announce(`${name}: ${next.join(" ")}`);
      moveTo(0, next);
    }
  };

  // Soft keyboards (Android) often send key "Unidentified": take digits from beforeinput instead.
  const onBeforeInput = (e: React.FormEvent<HTMLInputElement>) => {
    const data = (e.nativeEvent as InputEvent).data ?? "";
    e.preventDefault();
    const digits = data.replace(/\D/g, "");
    if (digits) typeDigits(digits);
  };

  const onClick = (e: React.MouseEvent<HTMLInputElement>) => {
    // An empty field always starts at the first segment, wherever it was clicked.
    if (!parts.some(Boolean)) return moveTo(0);
    const pos = e.currentTarget.selectionStart ?? 0;
    const i = spans.findIndex((s) => pos <= s.end);
    moveTo(i < 0 ? n - 1 : i, settle());
  };

  const display = segments
    .map((s, i) => (parts[i] || s.placeholder) + (s.separator ?? ""))
    .join("");
  const filled = !!value;

  return (
    <div data-slot="segmented-input" className="relative w-full">
      <span
        ref={announceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
      <Input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={display}
        onChange={() => {}}
        onKeyDown={onKeyDown}
        onBeforeInput={onBeforeInput}
        onClick={onClick}
        onFocus={() => moveTo(0)}
        onBlur={settle}
        disabled={disabled}
        aria-label={`${ariaLabel ?? name}${filled ? `: ${display}` : ""}, ${segments[active].label}`}
        aria-invalid={draft || undefined}
        aria-describedby={hintId}
        data-empty={!parts.some(Boolean) || undefined}
        className={cn(
          "data-[empty=true]:text-muted-foreground font-mono tracking-wider",
          className
        )}
      />
      <span id={hintId} className="sr-only">
        {`Type ${segments.map((s) => s.label).join(", ")}. Arrow keys change or move, Escape clears${shortcutHint ? `, ${shortcutHint}` : ""}.`}
      </span>
    </div>
  );
}

export { SegmentedInput };
export type { Segment, SegmentedInputProps };
