/**
 * @name vas
 * @description Visual analogue scale built on Slider: a ruler with major and minor ticks and end anchors, marked anywhere by finger, mouse or keyboard. Starts unmarked (no thumb) so the respondent is not anchored; horizontal or vertical.
 * @dependencies none
 * @type registry:ui
 */
"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

type VasAnchors = { min?: string; mid?: string; max?: string };

type VasProps = {
  /** The marked value, or null while unmarked (never shown as 0). */
  value?: number | null;
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  /** Snap step; 0.5 or 0.1 for decimal scales. */
  step?: number;
  orientation?: "horizontal" | "vertical";
  /** Labelled ticks every `majorInterval`; unlabelled ticks every `minorInterval`. 0 hides them. */
  majorInterval?: number;
  minorInterval?: number;
  anchors?: VasAnchors;
  /** Show the marked value under the scale. Off for a classic 100 mm line shown to patients. */
  showValue?: boolean;
  /** Spoken and shown value, e.g. (v) => `${v} out of 10`. */
  formatValue?: (value: number) => string;
  unmarkedLabel?: string;
  /** Text of the control that removes the mark. Default "Clear". */
  clearLabel?: string;
  readOnly?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

type Tick = { value: number; percent: number; major: boolean };

/** Tick marks from min to max; the major ones carry labels. Capped so a bad interval cannot flood the DOM. */
function vasTicks(
  min: number,
  max: number,
  major: number,
  minor: number
): Tick[] {
  const span = max - min;
  const step = Math.min(...[major, minor].filter((x) => x > 0));
  if (!(span > 0) || !Number.isFinite(step)) return [];
  const count = Math.min(400, Math.floor(span / step + 1e-6) + 1);
  return Array.from({ length: count }, (_, i) => {
    const value = Number((min + i * step).toFixed(6));
    const q = major > 0 ? (value - min) / major : NaN;
    return {
      value,
      percent: ((value - min) / span) * 100,
      major: Math.abs(q - Math.round(q)) < 1e-4,
    };
  });
}

const decimals = (step: number) =>
  step > 0 && step < 1 ? Math.min(3, Math.ceil(-Math.log10(step))) : 0;

function Vas({
  value = null,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  orientation = "horizontal",
  majorInterval,
  minorInterval,
  anchors,
  showValue = true,
  formatValue,
  unmarkedLabel = "Not marked",
  clearLabel = "Clear",
  readOnly = false,
  disabled = false,
  className,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: VasProps) {
  const nameId = React.useId();
  const readoutId = React.useId();
  const vertical = orientation === "vertical";
  const major = majorInterval ?? (max - min) / 10;
  const ticks = vasTicks(min, max, major, minorInterval ?? 0);
  const marked = value !== null && Number.isFinite(value);
  const text = marked
    ? (formatValue?.(value) ?? value.toFixed(decimals(step)))
    : unmarkedLabel;
  const labelledby = [ariaLabelledby, ariaLabel ? nameId : undefined, readoutId]
    .filter(Boolean)
    .join(" ");

  // Ticks sit in a box inset by half the thumb (size-4), so they line up with
  // the thumb centre, which Slider keeps inside the track ("edge" alignment).
  const tickRuler = (
    <div
      aria-hidden
      className={cn("relative", vertical ? "my-2 w-10" : "mx-2 h-7")}
    >
      {ticks.map((t) => (
        <div
          key={t.value}
          className="absolute flex items-center gap-1"
          style={
            vertical
              ? {
                  bottom: `${t.percent}%`,
                  left: 0,
                  transform: "translateY(50%)",
                }
              : {
                  left: `${t.percent}%`,
                  top: 0,
                  transform: "translateX(-50%)",
                  flexDirection: "column",
                }
          }
        >
          <span
            className={cn(
              "bg-muted-foreground/60 block",
              vertical
                ? t.major
                  ? "h-px w-3"
                  : "h-px w-1.5"
                : t.major
                  ? "h-3 w-px"
                  : "h-1.5 w-px"
            )}
          />
          {t.major && (
            <span className="text-muted-foreground text-[11px] leading-none tabular-nums">
              {Number(t.value.toFixed(4))}
            </span>
          )}
        </div>
      ))}
    </div>
  );

  const anchorText = (label: string | undefined, align: string) =>
    label ? (
      <span
        className={cn(
          "text-muted-foreground max-w-[45%] text-xs leading-tight",
          align
        )}
      >
        {label}
      </span>
    ) : (
      <span />
    );

  return (
    <div
      data-slot="vas"
      data-orientation={orientation}
      data-empty={!marked || undefined}
      // The thumb stops key events bubbling, so the wrapper catches Home and
      // friends, which change nothing at min while unmarked.
      onKeyDownCapture={(e) => {
        if (readOnly || disabled || marked) return;
        if (["Home", "ArrowLeft", "ArrowDown", "PageDown"].includes(e.key))
          onValueChange?.(min);
      }}
      className={cn(
        "flex w-full gap-1",
        vertical ? "flex-row items-stretch" : "flex-col",
        // Unmarked: no thumb or fill until the respondent marks the scale (focus still shows it).
        "data-[empty=true]:[&_[data-slot=slider-range]]:opacity-0 data-[empty=true]:[&_[data-slot=slider-thumb]:not(:focus-visible)]:opacity-0",
        className
      )}
    >
      {ariaLabel && (
        <span id={nameId} className="sr-only">
          {ariaLabel}
        </span>
      )}
      {vertical && (
        <div className="flex w-28 flex-col justify-between text-right">
          {anchorText(anchors?.max, "max-w-full")}
          {anchorText(anchors?.mid, "max-w-full")}
          {anchorText(anchors?.min, "max-w-full")}
        </div>
      )}
      <div
        className={cn(vertical ? "flex h-64 items-stretch gap-2" : "w-full")}
      >
        <Slider
          id={id}
          orientation={orientation}
          min={min}
          max={max}
          step={step}
          value={[marked ? value : min]}
          disabled={disabled}
          aria-labelledby={labelledby}
          aria-readonly={readOnly || undefined}
          onValueChange={(next) => {
            if (readOnly) return;
            const v = Array.isArray(next) ? next[0] : next;
            onValueChange?.(v);
          }}
          // Unmarked, the slider sits at min, so pressing at min changes
          // nothing and fires no onValueChange (nor onValueCommitted): a
          // press still unmarked when released marks min.
          onPointerUp={() => {
            if (!readOnly && !disabled && !marked) onValueChange?.(min);
          }}
          className={cn(
            readOnly && "pointer-events-none",
            vertical && "h-full"
          )}
        />
        {vertical && ticks.length > 0 && tickRuler}
      </div>
      {!vertical && ticks.length > 0 && tickRuler}
      {!vertical && (anchors?.min || anchors?.mid || anchors?.max) && (
        <div className="flex justify-between gap-2">
          {anchorText(anchors?.min, "text-left")}
          {anchorText(anchors?.mid, "text-center")}
          {anchorText(anchors?.max, "text-right")}
        </div>
      )}
      <div className={cn("flex items-center gap-2", vertical && "self-end")}>
        <p
          id={readoutId}
          className={cn(
            "text-sm tabular-nums",
            showValue
              ? marked
                ? "font-medium"
                : "text-muted-foreground"
              : "sr-only"
          )}
        >
          {text}
        </p>
        {marked && !readOnly && !disabled && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onValueChange?.(null)}
          >
            {clearLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

export { Vas, vasTicks };
export type { VasProps, VasAnchors };
