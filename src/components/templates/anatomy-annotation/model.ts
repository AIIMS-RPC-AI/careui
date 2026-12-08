/**
 * Pure annotation model: the stored payload, its validation, and the geometry helpers
 * the canvas needs. No React, no DOM, so `node --test` covers it.
 *
 * Ported from the EMR annotation contract (MIT), reduced to five tools. Coordinates are
 * normalized to the background image: (0,0) top-left, (1,1) bottom-right, independent of
 * the rendered size. The background carries its intrinsic size so a different image can
 * never silently reinterpret the same points.
 */

/**
 * v3: one document holds several views, each with its own background (intrinsic size) and
 * layers in that view's normalized coordinates. There is no v2 reader: the format is still in
 * development, so older stored drawings are not migrated.
 */
export const ANNOTATION_SCHEMA_VERSION = 3 as const;

/** Canvases per row, 1-up or 2-up; the clinician's choice is stored in the document. */
export const LAYOUTS = [1, 2] as const;
export type Layout = (typeof LAYOUTS)[number];
export const isLayout = (value: unknown): value is Layout =>
  LAYOUTS.some((l) => l === value);

export const TOOLS = [
  "freeform",
  "line",
  "arrow",
  "callout",
  "curve",
  "circle",
  "rectangle",
  "polygon",
  "text",
] as const;
export type Tool = (typeof TOOLS)[number];

/** `select` and `pan` never create a layer; `pan` scrolls a zoomed view. */
export const UI_TOOLS = ["select", "pan", ...TOOLS] as const;
export type UiTool = (typeof UI_TOOLS)[number];

export const isDrawingTool = (tool: UiTool): tool is Tool =>
  (TOOLS as readonly UiTool[]).includes(tool);

/** A locked canvas ignores the drawing tool: a drag pans instead of drawing. */
export const effectiveTool = (tool: UiTool, locked: boolean): UiTool =>
  locked ? "pan" : tool;

/** Tools whose marks are areas, so a fill pattern means something. */
export const FILLABLE_TOOLS: ReadonlySet<Tool> = new Set([
  "polygon",
  "circle",
  "rectangle",
  "freeform",
]);
/** Tools drawn by clicking successive points rather than dragging. */
export const CLICK_TOOLS: ReadonlySet<UiTool> = new Set(["polygon", "curve"]);

export const STROKE_STYLES = ["solid", "dashed", "sutured", "stapled"] as const;
export type StrokeStyle = (typeof STROKE_STYLES)[number];

export const FILL_PATTERNS = [
  "none",
  "hatch",
  "crosshatch",
  "lattice",
] as const;
export type FillPattern = (typeof FILL_PATTERNS)[number];

/** How corners and joins are drawn; absent on a layer means "round". */
export const CORNERS = ["round", "sharp"] as const;
export type Corner = (typeof CORNERS)[number];

export interface Point {
  x: number;
  y: number;
}

interface LayerCommon {
  id: string;
  /** The clinician's note for the mark, e.g. "horseshoe tear 2 o'clock". Editable in the list. */
  label: string;
  color: string;
  strokeWidth: number;
  /** Absent means visible. */
  visible?: boolean;
  strokeStyle?: StrokeStyle;
  fillPattern?: FillPattern;
  /** Absent means round; stored only when sharp. */
  corner?: Corner;
  /** Colour of the fill pattern; absent means the stroke colour. */
  fillColor?: string;
}

export interface TextLayer extends LayerCommon {
  tool: "text";
  point: Point;
  text: string;
  fontSize: number;
}
export interface LineLayer extends LayerCommon {
  tool: "line" | "arrow";
  points: readonly [Point, Point];
}
/** Text at the tail (`points[0]`), arrowhead at `points[1]`. */
export interface CalloutLayer extends LayerCommon {
  tool: "callout";
  points: readonly [Point, Point];
  text: string;
  fontSize: number;
}
/** `polygon` is always closed. */
export interface PathLayer extends LayerCommon {
  tool: "curve" | "polygon";
  points: readonly Point[];
}
/**
 * One mark made of one or more pen strokes (each a polyline, at least 2 points). `closed` only
 * serves the live polygon preview and is never stored.
 */
export interface FreeformLayer extends LayerCommon {
  tool: "freeform";
  strokes: readonly (readonly Point[])[];
  closed?: boolean;
}
export interface CircleLayer extends LayerCommon {
  tool: "circle";
  center: Point;
  radiusX: number;
  radiusY: number;
}
/** Axis-aligned box given by two opposite corners (rounded corners via `corner`). */
export interface RectangleLayer extends LayerCommon {
  tool: "rectangle";
  points: readonly [Point, Point];
}
export type Layer =
  | TextLayer
  | LineLayer
  | CalloutLayer
  | PathLayer
  | FreeformLayer
  | CircleLayer
  | RectangleLayer;

/** Longest stored outline accepted (characters); the largest bundled outline is about 28k. */
export const MAX_SVG_CHARS = 200_000;

/**
 * One drawn view: the outline it sits on and its marks. `svg` is the outline's own markup as
 * drawn on, stored so the drawing can be reproduced even if the bundled outline changes later.
 */
export interface AnnotationView {
  background: { imageId: string; width: number; height: number; svg?: string };
  layers: readonly Layer[];
}

export interface AnnotationDocument {
  version: typeof ANNOTATION_SCHEMA_VERSION;
  layout: Layout;
  /** One entry per enabled view, marks or not; imageIds are unique. */
  views: readonly AnnotationView[];
}

/** One stamp: a tool plus the style it draws with. The canvas knows no clinical meaning. */
export interface SymbolPreset {
  id: string;
  label: string;
  tool: Tool;
  strokeStyle?: StrokeStyle;
  fillPattern?: FillPattern;
  colour?: string;
  width?: number;
  /** Short letters shown as the stamp's icon where the tool glyph alone would be ambiguous. */
  badge?: string;
}
export interface SymbolSet {
  id: string;
  label: string;
  presets: readonly SymbolPreset[];
}

export interface Pen {
  color: string;
  width: number;
  strokeStyle?: StrokeStyle;
  fillPattern?: FillPattern;
  fillColor?: string;
  corner?: Corner;
  fontSize: number;
  label: string;
}

/** Pen colours offered beside the custom picker (the retina-drawing convention plus neutrals). */
export const PALETTE = [
  { id: "red", hex: "#dc2626" },
  { id: "blue", hex: "#2563eb" },
  { id: "green", hex: "#15803d" },
  { id: "yellow", hex: "#ca8a04" },
  { id: "orange", hex: "#ea580c" },
  { id: "purple", hex: "#7c3aed" },
  { id: "brown", hex: "#78350f" },
  { id: "black", hex: "#111827" },
] as const;
export const PEN_WIDTHS = [1, 2, 3, 5, 8] as const;
export const FONT_SIZES = [18, 28, 40, 56] as const;
export const ZOOM_STEPS = [50, 75, 100, 150, 200, 300] as const;

export const DEFAULT_PEN: Pen = {
  color: "#dc2626",
  width: 3,
  fontSize: 28,
  label: "",
};
export const MAX_UNDO = 40;
export const DEFAULT_TEXT = "Text";
/** Below this normalized length a drag is treated as an accidental click. */
const MIN_DRAG = 0.01;
const DECIMATE = 0.004;

export function emptyView(view: {
  id: string;
  width: number;
  height: number;
}): AnnotationView {
  return {
    background: { imageId: view.id, width: view.width, height: view.height },
    layers: [],
  };
}

/** Marks across every view. */
export const markCount = (doc: AnnotationDocument): number =>
  doc.views.reduce((sum, v) => sum + v.layers.length, 0);

/**
 * The document to store, or null when no view has a mark: an answer with nothing drawn is
 * cleared rather than saved as empty views.
 */
export function composeDocument(
  layout: Layout,
  views: readonly AnnotationView[]
): AnnotationDocument | null {
  const doc: AnnotationDocument = {
    version: ANNOTATION_SCHEMA_VERSION,
    layout,
    views,
  };
  return markCount(doc) ? doc : null;
}

export const clampUnit = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

const round = (value: number): number => Math.round(value * 10000) / 10000;
const unit = (p: Point): Point => ({
  x: round(clampUnit(p.x)),
  y: round(clampUnit(p.y)),
});
export const distance = (a: Point, b: Point): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

const pathLength = (points: readonly Point[]): number =>
  points.reduce((sum, p, i) => (i ? sum + distance(points[i - 1], p) : 0), 0);

/** Drop points closer than DECIMATE to their predecessor; always keep the last. */
export function simplifyPath(points: readonly Point[]): Point[] {
  const kept: Point[] = [];
  points.forEach((p, i) => {
    const last = kept[kept.length - 1];
    if (!last || distance(last, p) >= DECIMATE || i === points.length - 1) {
      kept.push(p);
    }
  });
  return kept;
}

/**
 * Click-built polygon: a click near the first point of a 3+ point draft closes it, a click on
 * an existing point is ignored, anything else adds a vertex (EMR `extendPolygonDraft`).
 */
export function extendPolygon(
  points: readonly Point[],
  p: Point
): { action: "close" } | { action: "update"; points: Point[] } {
  if (points.length > 2 && distance(points[0], p) < 0.018) {
    return { action: "close" };
  }
  if (points.some((q) => distance(q, p) < 0.005)) {
    return { action: "update", points: [...points] };
  }
  return { action: "update", points: [...points, p] };
}

/** A pen stroke ready to store: clamped, decimated; null when it is too short to be deliberate. */
export function freeformStroke(gesture: readonly Point[]): Point[] | null {
  const path = simplifyPath(gesture.map(unit));
  return path.length < 2 || pathLength(path) < MIN_DRAG ? null : path;
}

/** One freeform mark from several strokes (the pen lifted between them); null when none counts. */
export function buildFreeform(
  strokes: readonly (readonly Point[])[],
  pen: Pen,
  id: string
): Layer | null {
  const kept = strokes.flatMap((s) => {
    const stroke = freeformStroke(s);
    return stroke ? [stroke] : [];
  });
  const first = buildLayer("freeform", kept[0] ?? [], pen, id);
  return first && first.tool === "freeform"
    ? { ...first, strokes: kept }
    : null;
}

/**
 * Turn a finished gesture into a layer. Returns null for an accidental click (too short), so
 * the caller never stores an invisible mark. `text` feeds the text and callout tools.
 */
export function buildLayer(
  tool: Tool,
  gesture: readonly Point[],
  pen: Pen,
  id: string,
  text = ""
): Layer | null {
  const points = gesture.map(unit);
  if (!points.length) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const content = text.trim() || DEFAULT_TEXT;
  const common = {
    id,
    label: tool === "text" || tool === "callout" ? content : pen.label,
    color: pen.color,
    strokeWidth: pen.width,
    ...(pen.corner === "sharp" && tool !== "text"
      ? { corner: pen.corner }
      : {}),
    ...(pen.strokeStyle && tool !== "text"
      ? { strokeStyle: pen.strokeStyle }
      : {}),
    ...(pen.fillPattern &&
    pen.fillPattern !== "none" &&
    FILLABLE_TOOLS.has(tool)
      ? {
          fillPattern: pen.fillPattern,
          ...(pen.fillColor && pen.fillColor !== pen.color
            ? { fillColor: pen.fillColor }
            : {}),
        }
      : {}),
  };
  switch (tool) {
    case "text":
      return {
        ...common,
        tool,
        point: first,
        text: content,
        fontSize: pen.fontSize,
      };
    case "line":
    case "arrow":
      return distance(first, last) < MIN_DRAG
        ? null
        : { ...common, tool, points: [first, last] };
    case "rectangle":
      return Math.abs(first.x - last.x) < MIN_DRAG ||
        Math.abs(first.y - last.y) < MIN_DRAG
        ? null
        : { ...common, tool, points: [first, last] };
    case "callout":
      return distance(first, last) < MIN_DRAG
        ? null
        : {
            ...common,
            tool,
            points: [first, last],
            text: content,
            fontSize: pen.fontSize,
          };
    case "circle": {
      const radiusX = round(Math.abs(last.x - first.x) / 2);
      const radiusY = round(Math.abs(last.y - first.y) / 2);
      return radiusX < MIN_DRAG / 2 && radiusY < MIN_DRAG / 2
        ? null
        : {
            ...common,
            tool,
            center: unit({
              x: (first.x + last.x) / 2,
              y: (first.y + last.y) / 2,
            }),
            radiusX,
            radiusY,
          };
    }
    case "freeform": {
      const stroke = freeformStroke(gesture);
      return stroke ? { ...common, tool, strokes: [stroke] } : null;
    }
    case "curve":
      return points.length < 2 || pathLength(points) < MIN_DRAG
        ? null
        : { ...common, tool, points };
    case "polygon":
      return points.length < 3 ? null : { ...common, tool, points };
  }
}

export function penFromPreset(preset: SymbolPreset, base: Pen): Pen {
  return {
    ...base,
    color: preset.colour ?? base.color,
    width: preset.width ?? base.width,
    strokeStyle: preset.strokeStyle,
    fillPattern: preset.fillPattern,
    label: preset.label,
  };
}

/** Newest-last history capped at MAX_UNDO; the caller pushes the document before a change. */
export function pushHistory<T>(past: readonly T[], entry: T): T[] {
  return [...past, entry].slice(-MAX_UNDO);
}

/** Free zoom from pinch or Ctrl/⌘+scroll, kept within the button steps' range. */
export const clampZoom = (z: number): number =>
  Math.round(
    Math.min(ZOOM_STEPS[ZOOM_STEPS.length - 1], Math.max(ZOOM_STEPS[0], z))
  );

export function nextZoom(current: number, direction: "in" | "out"): number {
  const steps: readonly number[] = ZOOM_STEPS;
  return direction === "in"
    ? (steps.find((s) => s > current) ?? current)
    : ([...steps].reverse().find((s) => s < current) ?? current);
}

const isPositive = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0;
const isUnit = (v: unknown): v is number =>
  typeof v === "number" && v >= 0 && v <= 1;
const isPoint = (v: unknown): v is Point =>
  !!v &&
  typeof v === "object" &&
  isUnit((v as Point).x) &&
  isUnit((v as Point).y);
const isPoints = (v: unknown, min: number, max = Infinity): boolean =>
  Array.isArray(v) && v.length >= min && v.length <= max && v.every(isPoint);

function isLayer(value: unknown): value is Layer {
  if (!value || typeof value !== "object") return false;
  const l = value as Record<string, unknown>;
  if (
    typeof l.id !== "string" ||
    typeof l.label !== "string" ||
    typeof l.color !== "string" ||
    !isPositive(l.strokeWidth)
  )
    return false;
  if (l.visible !== undefined && typeof l.visible !== "boolean") return false;
  if (
    l.corner !== undefined &&
    !(CORNERS as readonly unknown[]).includes(l.corner)
  )
    return false;
  if (l.fillColor !== undefined && typeof l.fillColor !== "string")
    return false;
  if (
    l.strokeStyle !== undefined &&
    !(STROKE_STYLES as readonly unknown[]).includes(l.strokeStyle)
  )
    return false;
  if (
    l.fillPattern !== undefined &&
    !(FILL_PATTERNS as readonly unknown[]).includes(l.fillPattern)
  )
    return false;
  switch (l.tool) {
    case "text":
      return (
        isPoint(l.point) && typeof l.text === "string" && isPositive(l.fontSize)
      );
    case "line":
    case "arrow":
    case "rectangle":
      return isPoints(l.points, 2, 2);
    case "callout":
      return (
        isPoints(l.points, 2, 2) &&
        typeof l.text === "string" &&
        isPositive(l.fontSize)
      );
    case "freeform":
      return (
        Array.isArray(l.strokes) &&
        l.strokes.length >= 1 &&
        l.strokes.every((s) => isPoints(s, 2))
      );
    case "curve":
      return isPoints(l.points, 2);
    case "polygon":
      return isPoints(l.points, 3);
    case "circle":
      return isPoint(l.center) && isUnit(l.radiusX) && isUnit(l.radiusY);
    default:
      return false;
  }
}

export const serializeAnnotation = (doc: AnnotationDocument): string =>
  JSON.stringify(doc);

function isView(value: unknown): value is AnnotationView {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<AnnotationView>;
  const bg = v.background;
  return (
    !!bg &&
    typeof bg.imageId === "string" &&
    isPositive(bg.width) &&
    isPositive(bg.height) &&
    (bg.svg === undefined ||
      (typeof bg.svg === "string" &&
        bg.svg.length <= MAX_SVG_CHARS &&
        bg.svg.trimStart().startsWith("<"))) &&
    Array.isArray(v.layers) &&
    v.layers.every(isLayer)
  );
}

/** Parse a stored answer. Anything that is not a valid v3 document is null, never a throw. */
export function parseAnnotation(
  raw: string | null | undefined
): AnnotationDocument | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const doc = parsed as Partial<AnnotationDocument>;
  if (
    doc.version !== ANNOTATION_SCHEMA_VERSION ||
    !isLayout(doc.layout) ||
    !Array.isArray(doc.views) ||
    !doc.views.length ||
    !doc.views.every(isView) ||
    new Set(doc.views.map((v) => v.background.imageId)).size !==
      doc.views.length
  )
    return null;
  return doc as AnnotationDocument;
}

/** Arrowhead barbs at `to`, in image pixels, so the head keeps its shape on non-square images. */
export function arrowHead(
  from: Point,
  to: Point,
  width: number,
  height: number
): [Point, Point] {
  const dx = (to.x - from.x) * width;
  const dy = (to.y - from.y) * height;
  const angle = Math.atan2(dy, dx);
  const size = Math.max(width, height) * 0.03;
  const barb = (delta: number): Point => ({
    x: to.x * width - size * Math.cos(angle + delta),
    y: to.y * height - size * Math.sin(angle + delta),
  });
  return [barb(0.45), barb(-0.45)];
}

export type Segment = [number, number, number, number];

const TICK_SPEC = {
  sutured: { step: 0.018, half: 0.011 },
  stapled: { step: 0.032, half: 0.012 },
} as const;

/**
 * Cross ticks along a path for the sutured style; the stapled style adds two short legs per
 * tick (a bracket). Segments are [x1,y1,x2,y2] in image pixels. `closed` joins last to first.
 */
export function tickSegments(
  points: readonly Point[],
  style: "sutured" | "stapled",
  closed: boolean,
  width: number,
  height: number
): Segment[] {
  const path = closed && points.length ? [...points, points[0]] : points;
  const { step, half } = TICK_SPEC[style];
  const stepPx = Math.max(width, height) * step;
  const halfPx = Math.max(width, height) * half;
  const leg = Math.max(width, height) * 0.009;
  const out: Segment[] = [];
  let travelled = 0;
  let next = stepPx / 2;
  for (let i = 1; i < path.length && out.length < 600; i++) {
    const ax = path[i - 1].x * width;
    const ay = path[i - 1].y * height;
    const dx = path[i].x * width - ax;
    const dy = path[i].y * height - ay;
    const length = Math.hypot(dx, dy);
    for (; length > 0 && next <= travelled + length; next += stepPx) {
      const at = (next - travelled) / length;
      const ux = dx / length;
      const uy = dy / length;
      const cx = ax + dx * at;
      const cy = ay + dy * at;
      const px = cx - uy * halfPx;
      const py = cy + ux * halfPx;
      const qx = cx + uy * halfPx;
      const qy = cy - ux * halfPx;
      out.push([px, py, qx, qy]);
      if (style === "stapled") {
        out.push([px - ux * leg, py - uy * leg, px, py]);
        out.push([qx, qy, qx - ux * leg, qy - uy * leg]);
      }
    }
    travelled += length;
  }
  return out;
}

/** Smooth path through the points (Catmull-Rom as cubic Béziers), in image pixels. */
export function smoothPath(
  points: readonly Point[],
  width: number,
  height: number
): string {
  const px = points.map((p) => ({ x: p.x * width, y: p.y * height }));
  if (px.length < 2) return "";
  let d = `M${px[0].x},${px[0].y}`;
  for (let i = 0; i < px.length - 1; i++) {
    const p0 = px[i - 1] ?? px[i];
    const p1 = px[i];
    const p2 = px[i + 1];
    const p3 = px[i + 2] ?? p2;
    d += ` C${p1.x + (p2.x - p0.x) / 6},${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6},${p2.y - (p3.y - p1.y) / 6} ${p2.x},${p2.y}`;
  }
  return d;
}

/** Where a callout's text sits relative to its tail, away from the arrow (EMR placement rule). */
export function calloutLabel(
  layer: CalloutLayer,
  width: number,
  height: number
): { x: number; y: number; anchor: "start" | "middle" | "end" } {
  const tx = layer.points[0].x * width;
  const ty = layer.points[0].y * height;
  const dx = layer.points[1].x * width - tx;
  const dy = layer.points[1].y * height - ty;
  const gap = 8 * (width / 1000);
  if (Math.abs(dx) >= Math.abs(dy) * 0.6) {
    return {
      x: dx >= 0 ? tx - gap : tx + gap,
      y: ty,
      anchor: dx >= 0 ? "end" : "start",
    };
  }
  return {
    x: tx,
    y: dy >= 0 ? ty - gap : ty + gap + layer.fontSize * (width / 1000),
    anchor: "middle",
  };
}

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** The coordinates a layer owns (the circle's edge included), for moving and hit-testing. */
function layerBounds(layer: Layer): Bounds {
  if (layer.tool === "circle") {
    const { center: c, radiusX: rx, radiusY: ry } = layer;
    return { minX: c.x - rx, minY: c.y - ry, maxX: c.x + rx, maxY: c.y + ry };
  }
  const pts =
    layer.tool === "text"
      ? [layer.point]
      : layer.tool === "freeform"
        ? layer.strokes.flat()
        : layer.points;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/**
 * Shift a mark by (dx, dy) in normalized units. The delta is clamped so the whole mark stays
 * inside 0..1 (the shape is never squeezed); a zero effective move returns the same object.
 */
export function translateLayer(layer: Layer, dx: number, dy: number): Layer {
  const b = layerBounds(layer);
  const mx = Math.min(1 - b.maxX, Math.max(-b.minX, dx));
  const my = Math.min(1 - b.maxY, Math.max(-b.minY, dy));
  if (!mx && !my) return layer;
  const move = (p: Point): Point => unit({ x: p.x + mx, y: p.y + my });
  switch (layer.tool) {
    case "text":
      return { ...layer, point: move(layer.point) };
    case "circle":
      return { ...layer, center: move(layer.center) };
    case "line":
    case "arrow":
    case "rectangle":
    case "callout":
      return {
        ...layer,
        points: [move(layer.points[0]), move(layer.points[1])],
      };
    case "freeform":
      return { ...layer, strokes: layer.strokes.map((s) => s.map(move)) };
    default:
      return { ...layer, points: layer.points.map(move) };
  }
}

/** Distance from `p` to the segment a-b. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2
    ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
    : 0;
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}

const insidePolygon = (p: Point, pts: readonly Point[]): boolean =>
  pts.reduce((inside, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
      ? !inside
      : inside;
  }, false);

function layerHit(layer: Layer, p: Point, tol: number): boolean {
  switch (layer.tool) {
    case "circle": {
      const { center: c, radiusX: rx, radiusY: ry } = layer;
      return (
        ((p.x - c.x) / (rx + tol)) ** 2 + ((p.y - c.y) / (ry + tol)) ** 2 <= 1
      );
    }
    case "text": {
      // Baseline-left anchored; the extent is an estimate (0.55 em per character, one em tall).
      const em = layer.fontSize / 1000;
      const { x, y } = layer.point;
      return (
        p.x >= x - tol &&
        p.x <= x + layer.text.length * em * 0.55 + tol &&
        p.y >= y - em - tol &&
        p.y <= y + tol
      );
    }
    case "rectangle": {
      const b = layerBounds(layer);
      return (
        p.x >= b.minX - tol &&
        p.x <= b.maxX + tol &&
        p.y >= b.minY - tol &&
        p.y <= b.maxY + tol
      );
    }
    default: {
      const strokes =
        layer.tool === "freeform" ? layer.strokes : [layer.points];
      const closed = layer.tool === "polygon";
      return strokes.some((pts) => {
        if (closed && insidePolygon(p, pts)) return true;
        const n = closed ? pts.length : pts.length - 1;
        for (let i = 0; i < n; i++) {
          if (segmentDistance(p, pts[i], pts[(i + 1) % pts.length]) <= tol)
            return true;
        }
        return false;
      });
    }
  }
}

/** Id of the topmost visible mark within `tolerance` (normalized) of `point`, or null. */
export function hitLayer(
  layers: readonly Layer[],
  point: Point,
  tolerance: number
): string | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l.visible !== false && layerHit(l, point, tolerance)) return l.id;
  }
  return null;
}
