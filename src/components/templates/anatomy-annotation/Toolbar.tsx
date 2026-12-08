import * as React from "react";
import {
  ALargeSmall,
  Check,
  Hand,
  ListOrdered,
  Lock,
  LockOpen,
  MoreHorizontal,
  ChevronLeft,
  MessageSquareText,
  MoveUpRight,
  MousePointer2,
  Move,
  Pencil,
  Pentagon,
  Circle,
  RectangleHorizontal,
  Redo2,
  Scan,
  Slash,
  Spline,
  Square,
  SquareRoundCorner,
  Stamp,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  CORNER_LABEL,
  FILL_LABEL,
  STROKE_LABEL,
  TOOL_LABEL,
  colourLabel,
} from "./labels";
import {
  CORNERS,
  FILL_PATTERNS,
  FILLABLE_TOOLS,
  FONT_SIZES,
  PALETTE,
  PEN_WIDTHS,
  STROKE_STYLES,
  isDrawingTool,
  type FillPattern,
  type Pen,
  type StrokeStyle,
  type Tool,
  type UiTool,
} from "./model";
import { PHONE_TOOLS } from "./phone";
import { SYMBOL_SETS } from "./symbolData";

export interface ToolbarProps {
  /** Read-only readback keeps only pan, zoom and markers. */
  readOnly: boolean;
  tool: UiTool;
  stamp: string;
  onTool: (tool: UiTool) => void;
  onStamp: (id: string) => void;
  locked: boolean;
  onToggleLock: () => void;
  pen: Pen;
  onPen: (patch: Partial<Pen>) => void;
  textContent: string;
  onText: (text: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  canClear: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  zoom: number;
  onZoom: (action: "in" | "out" | "fit") => void;
  showMarkers: boolean;
  onToggleMarkers: () => void;
  /** The active outline is an eye view: list the Retina stamps first. */
  eyeView: boolean;
  /** Wide container: the toolbar is split in two, render it once per `part`. */
  vertical: boolean;
  /** With `vertical`: "top" is the view and history bar, "side" the annotation tools column. */
  part?: "top" | "side";
  /** Narrow editor: one row with the tool list, colour, history and a "more tools" panel. */
  phone: boolean;
  /** Phone: keep the image fixed (no pinch zoom or two-finger pan) while drawing or moving. */
  viewLocked: boolean;
  onToggleViewLock: () => void;
  /** Phone: a mark of the active view is selected, so Move and Done are offered. */
  markSelected: boolean;
  /** Phone Move toggle: pressed while moving; pressing it again is "done" and clears the selection. */
  moveMode: boolean;
  onToggleMove: () => void;
  /** Finish / Cancel the shape or freehand strokes in progress (always shown, disabled when n/a). */
  canFinish: boolean;
  canCancel: boolean;
  onFinish: () => void;
  onCancel: () => void;
  /** Active view's name and mark count, for the clear confirmation. */
  viewName: string;
  markCount: number;
}

const TOOL_ICON: Record<Tool, LucideIcon> = {
  freeform: Pencil,
  line: Slash,
  arrow: MoveUpRight,
  curve: Spline,
  circle: Circle,
  rectangle: RectangleHorizontal,
  polygon: Pentagon,
  text: Type,
  callout: MessageSquareText,
};
const DRAW_TOOLS: readonly Tool[] = [
  "freeform",
  "line",
  "arrow",
  "curve",
  "circle",
  "rectangle",
  "polygon",
];
const TEXT_TOOLS: readonly Tool[] = ["text", "callout"];

/** Left-column mode: groups stack with horizontal dividers, buttons sit two to a row, popovers open rightwards. */
const VerticalContext = React.createContext(false);

/** One icon button with a tooltip naming it; pressed toggles use the filled variant. */
function IconButton({
  icon: Icon,
  label,
  pressed,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            className="px-0"
            variant={pressed ? "default" : "outline"}
            aria-label={label}
            aria-pressed={pressed}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Icon-sized popover trigger; the name shows as the native tooltip (a popover trigger cannot also be a Tooltip trigger). */
function PopoverButton({
  label,
  disabled,
  trigger,
  scroll,
  children,
}: {
  label: string;
  disabled?: boolean;
  trigger: React.ReactNode;
  /** Cap the panel height and scroll it (tall panels on a phone). */
  scroll?: boolean;
  /** A function receives `close`, for items that are one-shot actions. */
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
}) {
  const vertical = React.useContext(VerticalContext);
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          className="px-0"
          variant="outline"
          title={label}
          aria-label={label}
          disabled={disabled}
        >
          {trigger}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className={
          scroll
            ? "max-h-[min(70vh,420px)] w-64 flex-col items-stretch gap-2 overflow-y-auto"
            : "flex w-auto max-w-64 flex-wrap items-center gap-1.5"
        }
        aria-label={label}
        side={vertical ? "right" : "bottom"}
        align={vertical ? "start" : "center"}
      >
        {typeof children === "function"
          ? children(() => setOpen(false))
          : children}
      </PopoverContent>
    </Popover>
  );
}

/** A group is announced by its aria-label only; dividers separate groups. */
function Group({
  label,
  divider = true,
  children,
}: {
  label: string;
  divider?: boolean;
  children: React.ReactNode;
}) {
  const vertical = React.useContext(VerticalContext);
  return (
    <>
      {divider &&
        (vertical ? (
          <Separator />
        ) : (
          <Separator orientation="vertical" className="hidden h-6 sm:block" />
        ))}
      <div
        role="group"
        aria-label={label}
        className={
          vertical
            ? "grid grid-cols-2 items-center justify-items-start gap-1"
            : "flex flex-wrap items-center gap-1"
        }
      >
        {children}
      </div>
    </>
  );
}

function LinePreview({ style, width }: { style: StrokeStyle; width: number }) {
  const ticks = style === "sutured" || style === "stapled";
  return (
    <svg
      viewBox="0 0 32 20"
      width={32}
      height={20}
      aria-hidden="true"
      stroke="currentColor"
      fill="none"
    >
      <line
        x1={3}
        y1={10}
        x2={29}
        y2={10}
        strokeWidth={width}
        strokeDasharray={style === "dashed" ? "5 3" : undefined}
        strokeLinecap="round"
      />
      {ticks &&
        [8, 14, 20, 26].map((x) => (
          <path
            key={x}
            d={
              style === "stapled"
                ? `M${x - 2} 5v10M${x - 2} 5h4M${x - 2} 15h4`
                : `M${x} 5v10`
            }
            strokeWidth={1.25}
          />
        ))}
    </svg>
  );
}

function FillPreview({
  pattern,
  color,
}: {
  pattern: FillPattern;
  color: string;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      width={20}
      height={20}
      aria-hidden="true"
      fill="none"
    >
      <rect
        x={2}
        y={2}
        width={16}
        height={16}
        stroke="currentColor"
        strokeWidth={1.25}
      />
      <g stroke={color} strokeWidth={1.25}>
        {pattern !== "none" && pattern !== "lattice" && (
          <path d="M2 18 18 2M2 10 10 2M10 18 18 10" />
        )}
        {pattern === "crosshatch" && (
          <path d="M2 2 18 18M10 2 18 10M2 10 10 18" />
        )}
        {pattern === "lattice" && (
          <path d="M7.3 2v16M12.7 2v16M2 7.3h16M2 12.7h16" />
        )}
      </g>
    </svg>
  );
}

function ColourChoices({
  value,
  onPick,
  customLabel,
}: {
  value: string;
  onPick: (hex: string) => void;
  customLabel: string;
}) {
  return (
    <>
      {PALETTE.map((c) => (
        <button
          key={c.id}
          type="button"
          title={colourLabel(c.id)}
          aria-label={colourLabel(c.id)}
          aria-pressed={value === c.hex}
          className={`size-6 rounded-full border ${value === c.hex ? "ring-foreground ring-2 ring-offset-2" : "border-border"}`}
          style={{ backgroundColor: c.hex }}
          onClick={() => onPick(c.hex)}
        />
      ))}
      <input
        type="color"
        aria-label={customLabel}
        title={customLabel}
        className="bg-background size-7 cursor-pointer rounded border p-0"
        value={value}
        onChange={(e) => onPick(e.target.value)}
      />
    </>
  );
}

/** A stamp's icon: its letter badge when it has one, else the glyph of the tool it draws with. */
function StampGlyph({ preset }: { preset: { tool: Tool; badge?: string } }) {
  const Icon = TOOL_ICON[preset.tool];
  return preset.badge ? (
    <span
      aria-hidden="true"
      className="min-w-5 text-center text-xs font-semibold"
    >
      {preset.badge}
    </span>
  ) : (
    <Icon />
  );
}

/** The current stamp's glyph, or the generic stamp icon while none is chosen. */
function ActiveStampIcon({ stamp }: { stamp: string }) {
  const preset = SYMBOL_SETS.flatMap((x) => x.presets).find(
    (x) => x.id === stamp
  );
  return preset ? <StampGlyph preset={preset} /> : <Stamp />;
}

const optionButton = (on: boolean) => (on ? "default" : "outline");

/**
 * Trash button that asks first. `inline` shows the question in the flow (inside a scrolling panel);
 * otherwise it is a popover. Cancel has focus, so Enter or Escape never wipes by accident, and
 * Escape cancels without leaving full screen.
 */
function ClearButton({
  disabled,
  count,
  view,
  inline,
  onClear,
  onDone,
}: {
  disabled: boolean;
  count: number;
  view: string;
  inline?: boolean;
  onClear: () => void;
  onDone?: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!open || !inline) return;
    cancelRef.current?.focus();
    // Capture on window, like the full-screen overlay's own Escape, so Cancel wins without leaving full screen.
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open, inline]);
  const question = (
    <div
      role="alertdialog"
      aria-label="Clear this view"
      data-anno-confirm=""
      className="flex w-full flex-col gap-2"
    >
      <p className="text-sm">
        {count === 1
          ? `Clear the 1 mark on ${view}?`
          : `Clear all ${count} marks on ${view}?`}
      </p>
      <div className="flex gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={() => {
            setOpen(false);
            onClear();
            onDone?.();
          }}
        >
          Clear
        </Button>
        <Button
          ref={cancelRef}
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
  if (inline)
    return (
      <div className="w-full">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <Trash2 />
          Clear this view
        </Button>
        {open && <div className="mt-1.5">{question}</div>}
      </div>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          className="px-0"
          variant="outline"
          title="Clear this view"
          aria-label="Clear this view"
          disabled={disabled}
        >
          <Trash2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto max-w-60"
        initialFocus={cancelRef}
        align="end"
      >
        {question}
      </PopoverContent>
    </Popover>
  );
}

/** A labelled group inside the More panel; a disabled group is dimmed like the bar's disabled buttons. */
function Section({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <fieldset
      disabled={disabled}
      className={`flex w-full min-w-0 flex-wrap items-center gap-1.5 ${disabled ? "opacity-50" : ""}`}
    >
      <legend className="text-muted-foreground p-0 text-xs">{label}</legend>
      {children}
    </fieldset>
  );
}

/** Stamp search and list; `onPick` lets a host panel close after a choice. */
function StampList({
  stamp,
  eyeView,
  onStamp,
  onPick,
}: {
  stamp: string;
  eyeView: boolean;
  onStamp: (id: string) => void;
  onPick?: () => void;
}) {
  const [stampQuery, setStampQuery] = React.useState("");
  const stampQ = stampQuery.trim().toLowerCase();
  const stampSets = eyeView
    ? [...SYMBOL_SETS].sort(
        (a, b) => Number(b.id === "retina") - Number(a.id === "retina")
      )
    : SYMBOL_SETS;
  const pick = (id: string) => {
    onStamp(id);
    onPick?.();
  };
  return (
    <>
      <Input
        type="search"
        className="h-9 w-full"
        aria-label="Find a stamp"
        title="Find a stamp"
        placeholder="Find a stamp"
        value={stampQuery}
        onChange={(e) => setStampQuery(e.target.value)}
      />
      <ul className="max-h-72 w-56 overflow-auto">
        <li>
          <Button
            type="button"
            size="sm"
            variant={optionButton(!stamp)}
            className="w-full justify-start"
            aria-pressed={!stamp}
            onClick={() => pick("")}
          >
            No stamp
          </Button>
        </li>
        {stampSets
          .filter((set) =>
            set.presets.some(
              (x) => !stampQ || x.label.toLowerCase().includes(stampQ)
            )
          )
          .map((set) => (
            <li key={set.id} role="group" aria-label={set.label}>
              <p className="text-muted-foreground mt-1 text-xs">{set.label}</p>
              <ul>
                {set.presets.map((s) => {
                  if (stampQ && !s.label.toLowerCase().includes(stampQ))
                    return null;
                  return (
                    <li key={s.id}>
                      <Button
                        type="button"
                        size="sm"
                        variant={optionButton(stamp === s.id)}
                        className="w-full justify-start"
                        aria-pressed={stamp === s.id}
                        onClick={() => pick(s.id)}
                      >
                        <StampGlyph preset={s} />
                        {s.label}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
      </ul>
    </>
  );
}

/** Phone tool list: every drawing tool as a row; the stamp row swaps the list for the stamp list. */
function ToolList({
  tool,
  stamp,
  eyeView,
  onTool,
  onStamp,
  close,
}: {
  tool: UiTool;
  stamp: string;
  eyeView: boolean;
  onTool: (tool: UiTool) => void;
  onStamp: (id: string) => void;
  close: () => void;
}) {
  const [stamps, setStamps] = React.useState(false);
  if (stamps)
    return (
      <>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-full justify-start"
          onClick={() => setStamps(false)}
        >
          <ChevronLeft />
          Drawing tools
        </Button>
        <StampList
          stamp={stamp}
          eyeView={eyeView}
          onStamp={onStamp}
          onPick={close}
        />
      </>
    );
  return (
    <ul className="w-44">
      {PHONE_TOOLS.map((id) => {
        const on = id === "stamp" ? !!stamp : tool === id && !stamp;
        const Icon = id === "stamp" ? Stamp : TOOL_ICON[id];
        return (
          <li key={id}>
            <Button
              type="button"
              variant={optionButton(on)}
              className="h-9 w-full justify-start"
              aria-pressed={on}
              onClick={() => {
                if (id === "stamp") return setStamps(true);
                onTool(id);
                close();
              }}
            >
              <Icon />
              {id === "stamp" ? "Stamp" : TOOL_LABEL[id]}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

/** The label/content box for the text and callout tools. */
export function TextField({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <Input
      className="h-9 w-full"
      aria-label="Label text"
      title="Label text"
      placeholder="Text for the mark"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/**
 * Four groups of icon buttons (view, draw, text, outline and fill) plus trailing history. Controls
 * that do not apply to the active tool are disabled, not removed, so the bar does not jump.
 */
export function Toolbar(p: ToolbarProps) {
  const drawing = isDrawingTool(p.tool);
  const usesText = p.tool === "text" || p.tool === "callout";
  const stroked = drawing && p.tool !== "text";
  const fillable = isDrawingTool(p.tool) && FILLABLE_TOOLS.has(p.tool);
  const strokeStyle = p.pen.strokeStyle ?? "solid";
  const fillPattern = p.pen.fillPattern ?? "none";
  const fillColour = p.pen.fillColor ?? p.pen.color;
  const corner = p.pen.corner ?? "round";
  const toolButton = (id: Tool) => (
    <IconButton
      key={id}
      icon={TOOL_ICON[id]}
      label={TOOL_LABEL[id]}
      pressed={p.tool === id && !p.stamp}
      onClick={() => p.onTool(id)}
    />
  );
  const sizeChoices = FONT_SIZES.map((f) => (
    <Button
      key={f}
      type="button"
      size="sm"
      variant={optionButton(p.pen.fontSize === f)}
      aria-pressed={p.pen.fontSize === f}
      aria-label={`Text size ${f}`}
      title={`Text size ${f}`}
      onClick={() => p.onPen({ fontSize: f })}
    >
      {f}
    </Button>
  ));
  const colourChoices = (
    <ColourChoices
      value={p.pen.color}
      customLabel="Custom colour"
      onPick={(color) => p.onPen({ color })}
    />
  );
  const widthChoices = [...new Set<number>([...PEN_WIDTHS, p.pen.width])]
    .sort((a, b) => a - b)
    .map((w) => (
      <Button
        key={w}
        type="button"
        size="sm"
        variant={optionButton(p.pen.width === w)}
        aria-pressed={p.pen.width === w}
        aria-label={`${w} px`}
        title={`${w} px`}
        onClick={() => p.onPen({ width: w })}
      >
        <LinePreview style="solid" width={Math.min(w, 6)} />
        {w} px
      </Button>
    ));
  const styleChoices = STROKE_STYLES.map((s) => (
    <Button
      key={s}
      type="button"
      size="sm"
      variant={optionButton(strokeStyle === s)}
      aria-pressed={strokeStyle === s}
      aria-label={STROKE_LABEL[s]}
      title={STROKE_LABEL[s]}
      onClick={() =>
        p.onPen({
          strokeStyle: s === "solid" ? undefined : s,
        })
      }
    >
      <LinePreview style={s} width={2} />
    </Button>
  ));
  const cornerChoices = CORNERS.map((c) => (
    <Button
      key={c}
      type="button"
      size="icon-sm"
      className="px-0"
      variant={optionButton(corner === c)}
      aria-pressed={corner === c}
      aria-label={CORNER_LABEL[c]}
      title={CORNER_LABEL[c]}
      onClick={() => p.onPen({ corner: c })}
    >
      {c === "sharp" ? <Square /> : <SquareRoundCorner />}
    </Button>
  ));
  const fillChoices = (
    <>
      <div role="group" aria-label="Fill pattern" className="flex w-full gap-1">
        {FILL_PATTERNS.map((f) => (
          <Button
            key={f}
            type="button"
            size="icon-sm"
            className="px-0"
            variant={optionButton(fillPattern === f)}
            aria-pressed={fillPattern === f}
            aria-label={FILL_LABEL[f]}
            title={FILL_LABEL[f]}
            onClick={() => p.onPen({ fillPattern: f })}
          >
            <FillPreview pattern={f} color="currentColor" />
          </Button>
        ))}
      </div>
      <div
        role="group"
        aria-label="Fill colour"
        className="flex w-full flex-wrap items-center gap-1.5"
      >
        <ColourChoices
          value={fillColour}
          customLabel="Fill colour"
          onPick={(fillColor) => p.onPen({ fillColor })}
        />
      </div>
    </>
  );
  const colourPopover = (
    <PopoverButton
      label="Colour"
      disabled={!drawing}
      trigger={
        <span
          className="border-border size-6 shrink-0 rounded-full border-2"
          style={{ backgroundColor: p.pen.color }}
        />
      }
    >
      {colourChoices}
    </PopoverButton>
  );
  const historyButtons = (
    <>
      <IconButton
        icon={Undo2}
        label="Undo"
        disabled={!p.canUndo}
        onClick={p.onUndo}
      />
      <IconButton
        icon={Redo2}
        label="Redo"
        disabled={!p.canRedo}
        onClick={p.onRedo}
      />
    </>
  );
  const finishCancel = (
    <>
      <IconButton
        icon={Check}
        label="Finish shape"
        disabled={!p.canFinish}
        onClick={p.onFinish}
      />
      <IconButton
        icon={X}
        label="Cancel shape"
        disabled={!p.canCancel}
        onClick={p.onCancel}
      />
    </>
  );
  const view = (
    <Group label="View and canvas" divider={false}>
      {!p.readOnly && (
        <IconButton
          icon={MousePointer2}
          label={TOOL_LABEL.select}
          pressed={p.tool === "select"}
          onClick={() => p.onTool("select")}
        />
      )}
      <IconButton
        icon={Hand}
        label={TOOL_LABEL.pan}
        pressed={p.tool === "pan"}
        onClick={() => p.onTool("pan")}
      />
      {!p.readOnly && (
        <IconButton
          icon={p.locked ? Lock : LockOpen}
          label="Lock canvas (drag pans instead of drawing)"
          pressed={p.locked}
          onClick={p.onToggleLock}
        />
      )}
      <IconButton
        icon={ZoomOut}
        label="Zoom out"
        onClick={() => p.onZoom("out")}
      />
      <span className="min-w-9 text-center text-xs" aria-live="polite">
        {p.zoom}%
      </span>
      <IconButton
        icon={ZoomIn}
        label="Zoom in"
        onClick={() => p.onZoom("in")}
      />
      <IconButton
        icon={Scan}
        label="Fit to view"
        onClick={() => p.onZoom("fit")}
      />
      <IconButton
        icon={ListOrdered}
        label="Number markers"
        pressed={p.showMarkers}
        onClick={p.onToggleMarkers}
      />
    </Group>
  );
  const side = p.vertical && p.part === "side";
  const showTop = !p.vertical || p.part === "top";
  const showSide = !p.vertical || p.part === "side";
  if (p.readOnly) {
    if (!showTop) return null;
    return (
      <TooltipProvider>
        <div role="toolbar" aria-label="Annotation tools" className="flex">
          {view}
        </div>
      </TooltipProvider>
    );
  }
  if (p.phone) {
    const activeTool = isDrawingTool(p.tool) ? p.tool : "freeform";
    const ToolIcon = TOOL_ICON[activeTool];
    return (
      <TooltipProvider>
        <VerticalContext.Provider value={false}>
          <div className="space-y-1">
            <div
              role="toolbar"
              aria-label="Annotation tools"
              className="flex flex-nowrap items-center justify-between gap-1"
            >
              <PopoverButton
                label="Drawing tools"
                trigger={
                  p.stamp ? <ActiveStampIcon stamp={p.stamp} /> : <ToolIcon />
                }
              >
                {(close) => (
                  <ToolList
                    tool={p.tool}
                    stamp={p.stamp}
                    eyeView={p.eyeView}
                    onTool={p.onTool}
                    onStamp={p.onStamp}
                    close={close}
                  />
                )}
              </PopoverButton>
              {/* Seven fixed buttons fit CARE's narrow form card; colour and redo live in More. */}
              <IconButton
                icon={Undo2}
                label="Undo"
                disabled={!p.canUndo}
                onClick={p.onUndo}
              />
              <IconButton
                icon={p.viewLocked ? Lock : LockOpen}
                label="Lock view (no zoom or pan)"
                pressed={p.viewLocked}
                onClick={p.onToggleViewLock}
              />
              <IconButton
                icon={Move}
                label="Move selected mark"
                pressed={p.moveMode}
                disabled={!p.markSelected}
                onClick={p.onToggleMove}
              />
              {finishCancel}
              <PopoverButton
                label="More tools"
                scroll
                trigger={<MoreHorizontal />}
              >
                {(close) => (
                  <>
                    <Section label="Colour" disabled={!drawing}>
                      {colourChoices}
                    </Section>
                    <Section label="History">
                      <IconButton
                        icon={Redo2}
                        label="Redo"
                        disabled={!p.canRedo}
                        onClick={p.onRedo}
                      />
                    </Section>
                    <Section label="Pen width" disabled={!stroked}>
                      {widthChoices}
                    </Section>
                    <Section label="Line style" disabled={!stroked}>
                      {styleChoices}
                    </Section>
                    <Section label="Corner shape" disabled={!stroked}>
                      {cornerChoices}
                    </Section>
                    <Section label="Fill pattern" disabled={!fillable}>
                      {fillChoices}
                    </Section>
                    <Section label="Text size" disabled={!usesText}>
                      {sizeChoices}
                    </Section>
                    <Section label="View and canvas">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          p.onZoom("fit");
                          close();
                        }}
                      >
                        <Scan />
                        Fit to view
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={optionButton(p.showMarkers)}
                        aria-pressed={p.showMarkers}
                        onClick={p.onToggleMarkers}
                      >
                        <ListOrdered />
                        Number markers
                      </Button>
                    </Section>
                    <ClearButton
                      inline
                      disabled={!p.canClear}
                      count={p.markCount}
                      view={p.viewName}
                      onClear={p.onClear}
                      onDone={close}
                    />
                  </>
                )}
              </PopoverButton>
            </div>
            {usesText && (
              <TextField value={p.textContent} onChange={p.onText} />
            )}
          </div>
        </VerticalContext.Provider>
      </TooltipProvider>
    );
  }
  return (
    <TooltipProvider>
      <VerticalContext.Provider value={side}>
        <div className="space-y-1">
          <div
            className={
              side ? "space-y-1" : "flex flex-wrap items-center gap-x-2 gap-y-1"
            }
            role="toolbar"
            aria-label="Annotation tools"
          >
            {showTop && view}
            {showSide && (
              <>
                <Group label="Draw tools" divider={!p.vertical}>
                  {DRAW_TOOLS.map(toolButton)}
                  <PopoverButton
                    label="Stamp"
                    trigger={<ActiveStampIcon stamp={p.stamp} />}
                  >
                    <StampList
                      stamp={p.stamp}
                      eyeView={p.eyeView}
                      onStamp={p.onStamp}
                    />
                  </PopoverButton>
                  {finishCancel}
                </Group>
                <Group label="Text">
                  {TEXT_TOOLS.map(toolButton)}
                  <PopoverButton
                    label="Text size"
                    disabled={!usesText}
                    trigger={<ALargeSmall />}
                  >
                    {sizeChoices}
                  </PopoverButton>
                </Group>
                <Group label="Outline and fill">
                  {colourPopover}
                  <PopoverButton
                    label="Pen width"
                    disabled={!stroked}
                    trigger={
                      <LinePreview
                        style="solid"
                        width={Math.min(p.pen.width, 6)}
                      />
                    }
                  >
                    {widthChoices}
                  </PopoverButton>
                  <PopoverButton
                    label="Line style"
                    disabled={!stroked}
                    trigger={<LinePreview style={strokeStyle} width={2} />}
                  >
                    {styleChoices}
                  </PopoverButton>
                  <PopoverButton
                    label="Corner shape"
                    disabled={!stroked}
                    trigger={
                      corner === "sharp" ? <Square /> : <SquareRoundCorner />
                    }
                  >
                    {cornerChoices}
                  </PopoverButton>
                  <PopoverButton
                    label="Fill pattern"
                    disabled={!fillable}
                    trigger={
                      <FillPreview pattern={fillPattern} color={fillColour} />
                    }
                  >
                    {fillChoices}
                  </PopoverButton>
                </Group>
              </>
            )}
            {showTop && (
              <Group label="History">
                {historyButtons}
                <ClearButton
                  disabled={!p.canClear}
                  count={p.markCount}
                  view={p.viewName}
                  onClear={p.onClear}
                />
              </Group>
            )}
          </div>
          {usesText && !p.vertical && (
            <TextField value={p.textContent} onChange={p.onText} />
          )}
        </div>
      </VerticalContext.Provider>
    </TooltipProvider>
  );
}
