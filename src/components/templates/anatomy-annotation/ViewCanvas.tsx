import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { LayerPattern, LayerShape } from "./LayerShape";
import { layerVisible, layoutMarkers } from "./layers";
import {
  buildFreeform,
  buildLayer,
  clampZoom,
  CLICK_TOOLS,
  distance,
  extendPolygon,
  freeformStroke,
  hitLayer,
  isDrawingTool,
  translateLayer,
  type Layer,
  type Pen,
  type Point,
  type UiTool,
} from "./model";
import { loadOutlineUri, svgUri } from "./svgLoader";
import type { AnatomyView } from "./templates";

/** Gutter beside the image, as a fraction of the image width, that holds the number markers. */
const GUTTER = 0.09;

interface Props {
  view: AnatomyView;
  /** Read mode: the outline markup saved with the answer, drawn instead of the bundled file. */
  savedSvg?: string;
  layers: readonly Layer[];
  /** Heading above the canvas (multi-up layouts); null when tabs already name the view. */
  caption: string | null;
  /** Controls drawn over the image (e.g. remove view at the bottom-right). */
  overlay?: ReactNode;
  /** The canvas the shared toolbar acts on. */
  active: boolean;
  readOnly: boolean;
  tool: UiTool;
  pen: Pen;
  textContent: string;
  zoom: number;
  /** Set this view's zoom (pinch, Ctrl/⌘+scroll). */
  onZoomTo: (zoom: number) => void;
  showMarkers: boolean;
  /** Full screen: use the whole height instead of the inline cap. */
  tall: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Phone Move mode: a one-finger drag moves the selected mark instead of drawing. */
  moveSelected: boolean;
  /** Ignore two-finger zoom/pan and Ctrl/⌘+wheel zoom so the image stays fixed. */
  viewLocked: boolean;
  /** The active canvas hands the toolbar its Finish / Cancel actions and whether they apply. */
  onControls: (controls: DraftControls) => void;
  onDraftState: (state: DraftState) => void;
  onActivate: () => void;
  /** Replace this view's layers; the parent owns history and the stored document. */
  onCommit: (layers: readonly Layer[]) => void;
}

export interface DraftControls {
  finish: () => void;
  cancel: () => void;
}
export interface DraftState {
  canFinish: boolean;
  canCancel: boolean;
}

/** Pick radius (normalized) for a mark under a finger or a mouse pointer. */
const PICK = { touch: 0.035, mouse: 0.015 } as const;
/** Arrow-key nudge of the selected mark (normalized); Shift takes the large step. */
const NUDGE = 0.005;
const NUDGE_BIG = 0.05;
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** One view's drawing surface: outline, marks, number markers and the gesture in progress. */
export function ViewCanvas(p: Props) {
  const { view, layers, tool, pen, active, readOnly } = p;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  // Pinch and Ctrl/⌘+scroll zoom keep the point under the fingers or cursor in place.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{
    dist: number;
    zoom: number;
    x: number;
    y: number;
  } | null>(null);
  const anchor = useRef<{
    fx: number;
    fy: number;
    cx: number;
    cy: number;
  } | null>(null);
  const zoomAt = (next: number, clientX: number, clientY: number) => {
    const box = scrollRef.current;
    const svg = svgRef.current;
    const z = clampZoom(next);
    if (!box || !svg || z === p.zoom || p.viewLocked) return;
    const r = svg.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    anchor.current = {
      fx: (clientX - r.left) / r.width,
      fy: (clientY - r.top) / r.height,
      cx: clientX - b.left,
      cy: clientY - b.top,
    };
    p.onZoomTo(z);
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    const box = scrollRef.current;
    const svg = svgRef.current;
    if (!a || !box || !svg) return;
    anchor.current = null;
    const r = svg.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    box.scrollLeft += r.left + a.fx * r.width - b.left - a.cx;
    box.scrollTop += r.top + a.fy * r.height - b.top - a.cy;
  }, [p.zoom]);
  const zoomNow = useRef(p.zoom);
  useEffect(() => {
    zoomNow.current = p.zoom;
  }, [p.zoom]);
  const zoomRef = useRef(zoomAt);
  useEffect(() => {
    zoomRef.current = zoomAt;
  });
  // React's onWheel is passive, so stopping the page itself from zooming needs a native listener.
  // Trackpad pinch arrives as a wheel event with ctrlKey set.
  // ponytail: Safari's trackpad pinch uses non-standard gesture events and is not handled.
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomRef.current(
        zoomNow.current * Math.exp(-e.deltaY * 0.01),
        e.clientX,
        e.clientY
      );
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, []);
  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  };
  const [draft, setDraft] = useState<Point[]>([]);
  const [hover, setHover] = useState<Point | null>(null);
  const [dragging, setDragging] = useState(false);
  // A mark being dragged: its id and the pointer's start and current position (normalized).
  const [moving, setMoving] = useState<{
    id: string;
    from: Point;
    to: Point;
  } | null>(null);
  const [overSelected, setOverSelected] = useState(false);
  const [outline, setOutline] = useState<{ asset: string; uri: string } | null>(
    null
  );

  // A saved outline is drawn as stored; otherwise the bundled file is loaded.
  const savedUri = useMemo(
    () => (p.savedSvg ? svgUri(p.savedSvg) : null),
    [p.savedSvg]
  );
  useEffect(() => {
    if (p.savedSvg) return;
    let cancelled = false;
    void loadOutlineUri(view.asset).then((uri) => {
      if (!cancelled && uri) setOutline({ asset: view.asset, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [view.asset, p.savedSvg]);

  // Freehand strokes already lifted, waiting to be finished as ONE mark. Unlike the shape in
  // progress they survive a tool or canvas change (they are committed instead, see below).
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const cancelDraft = () => {
    setDraft([]);
    setHover(null);
    setDragging(false);
  };
  // A half-drawn shape belongs to the canvas and tool it was started with: changing the tool or
  // leaving the canvas drops it. (Becoming active must not, or the press that activates a canvas
  // would cancel its own first stroke.)
  const [seenTool, setSeenTool] = useState(tool);
  const leftCanvas =
    !active && (draft.length > 0 || dragging || hover !== null);
  if (seenTool !== tool || leftCanvas) {
    setSeenTool(tool);
    cancelDraft();
  }

  const { width, height } = view;
  const scale = width / 1000;
  const gutter = p.showMarkers ? width * GUTTER : 0;
  const aspect = (width + 2 * gutter) / height;
  // While dragging, every render uses the moved copy; the stored layers change only on release.
  const shownLayers = moving
    ? layers.map((l) =>
        l.id === moving.id
          ? translateLayer(
              l,
              moving.to.x - moving.from.x,
              moving.to.y - moving.from.y
            )
          : l
      )
    : layers;
  const markers = p.showMarkers
    ? layoutMarkers(shownLayers, width / height)
    : [];
  const gesture = draft.length > 0;
  const addLayer = (layer: Layer) => p.onCommit([...layers, layer]);

  const toPoint = (e: PointerEvent<SVGSVGElement>): Point => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x:
        (-gutter +
          ((e.clientX - rect.left) / rect.width) * (width + 2 * gutter)) /
        width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };
  const newId = () => crypto.randomUUID();

  const finishStrokes = () => {
    const layer = buildFreeform(strokes, pen, newId());
    setStrokes([]);
    cancelDraft();
    if (layer) addLayer(layer);
  };
  const cancelAll = () => {
    cancelDraft();
    setStrokes([]);
  };
  const finishDraft = (points: readonly Point[] = draft) => {
    const layer =
      tool === "polygon" || tool === "curve"
        ? buildLayer(tool, points, pen, newId())
        : null;
    cancelDraft();
    if (layer) addLayer(layer);
  };

  const minPoints = tool === "polygon" ? 3 : 2;
  const canFinish = CLICK_TOOLS.has(tool)
    ? draft.length >= minPoints
    : tool === "freeform" && strokes.length > 0;
  const canCancel = draft.length > 0 || strokes.length > 0;
  const finish = () => (tool === "freeform" ? finishStrokes() : finishDraft());
  const latest = useRef({ finish, cancel: cancelAll, flush: () => {} });
  useEffect(() => {
    latest.current = {
      finish,
      cancel: cancelAll,
      flush: () => strokes.length && finishStrokes(),
    };
  });
  useEffect(() => {
    if (!active) return;
    p.onControls({
      finish: () => latest.current.finish(),
      cancel: () => latest.current.cancel(),
    });
    p.onDraftState({ canFinish, canCancel });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, canFinish, canCancel]);
  // Pending strokes are work: changing tool or canvas commits them rather than dropping them.
  useEffect(() => {
    if (strokes.length && (tool !== "freeform" || !active))
      latest.current.flush();
  }, [tool, active, strokes.length]);
  useEffect(() => () => latest.current.flush(), []);

  // With the view locked a second finger is ignored outright, so a stroke or drag in progress
  // is not turned into a pinch and does not jump to the stray touch.
  const stray = (e: PointerEvent<SVGSVGElement>) =>
    p.viewLocked &&
    pointers.current.size > 0 &&
    !pointers.current.has(e.pointerId);
  const pick = (e: PointerEvent<SVGSVGElement>) =>
    hitLayer(
      layers,
      toPoint(e),
      PICK[e.pointerType === "touch" ? "touch" : "mouse"]
    );

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    p.onActivate();
    if (stray(e)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // A second finger turns the gesture into a pinch: drop any stroke or pan just started.
      cancelDraft();
      setMoving(null);
      panRef.current = null;
      const s = spread();
      pinch.current = { dist: s.dist, zoom: p.zoom, x: s.x, y: s.y };
      return;
    }
    if (pinch.current) return;
    if (readOnly) return;
    if (tool === "select") {
      // Select tool (or phone Move mode): press a mark to pick it up. Move mode with a mark
      // already selected drags it from anywhere, since a finger cannot hit a thin line.
      const hit = pick(e);
      const id =
        hit ??
        (p.moveSelected && layers.some((l) => l.id === p.selectedId)
          ? p.selectedId
          : null);
      if (hit) p.onSelect(hit);
      else if (!p.moveSelected) p.onSelect(null);
      if (!id) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const at = toPoint(e);
      setMoving({ id, from: at, to: at });
      return;
    }
    if (!isDrawingTool(tool) && tool !== "pan") return;
    if (tool === "pan") {
      const box = scrollRef.current;
      if (!box) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      panRef.current = {
        x: e.clientX,
        y: e.clientY,
        left: box.scrollLeft,
        top: box.scrollTop,
      };
      return;
    }
    const pt = toPoint(e);
    if (tool === "text") {
      addLayer(buildLayer("text", [pt], pen, newId(), p.textContent)!);
      return;
    }
    if (tool === "polygon") {
      const next = extendPolygon(draft, pt);
      if (next.action === "close") finishDraft();
      else setDraft(next.points);
      return;
    }
    if (tool === "curve") {
      if (!draft.length || distance(draft[draft.length - 1], pt) >= 0.005) {
        setDraft([...draft, pt]);
      }
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setDraft([pt]);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (stray(e)) return;
    if (pointers.current.has(e.pointerId))
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current) {
      if (pointers.current.size < 2) return;
      const now = spread();
      // Two fingers also pan: scroll by the midpoint's travel first, so the zoom below anchors on
      // the new midpoint and a pan-only move (zoom unchanged) is not lost.
      const box = scrollRef.current;
      if (box) {
        box.scrollLeft -= now.x - pinch.current.x;
        box.scrollTop -= now.y - pinch.current.y;
      }
      pinch.current.x = now.x;
      pinch.current.y = now.y;
      if (pinch.current.dist > 0)
        zoomAt(
          (pinch.current.zoom * now.dist) / pinch.current.dist,
          now.x,
          now.y
        );
      return;
    }
    const pan = panRef.current;
    if (pan && scrollRef.current) {
      scrollRef.current.scrollLeft = pan.left - (e.clientX - pan.x);
      scrollRef.current.scrollTop = pan.top - (e.clientY - pan.y);
      return;
    }
    if (moving) {
      const to = toPoint(e);
      setMoving((m) => m && { ...m, to });
      return;
    }
    if (tool === "select" && !readOnly) {
      setOverSelected(!!p.selectedId && pick(e) === p.selectedId);
      return;
    }
    if (!gesture || readOnly) return;
    const pt = toPoint(e);
    if (CLICK_TOOLS.has(tool)) setHover(pt);
    else if (dragging)
      setDraft((d) => (tool === "freeform" ? [...d, pt] : [d[0], pt]));
  };
  const release = (e: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    if (stray(e)) return;
    release(e);
    panRef.current = null;
    if (moving) {
      // One history entry per drag: the parent snapshots the old position when we commit.
      const from = layers.find((l) => l.id === moving.id);
      const moved =
        from &&
        translateLayer(
          from,
          moving.to.x - moving.from.x,
          moving.to.y - moving.from.y
        );
      setMoving(null);
      if (from && moved && moved !== from)
        p.onCommit(layers.map((l) => (l === from ? moved : l)));
      return;
    }
    if (!dragging) return;
    setDragging(false);
    if (tool === "freeform") {
      const stroke = freeformStroke(draft);
      setDraft([]);
      if (stroke) setStrokes((all) => [...all, stroke]);
      return;
    }
    const layer =
      !isDrawingTool(tool) || tool === "text"
        ? null
        : buildLayer(tool, draft, pen, newId(), p.textContent);
    setDraft([]);
    if (layer) addLayer(layer);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = ARROWS[e.key];
    const sel = layers.find((l) => l.id === p.selectedId);
    if (dir && sel && !readOnly) {
      e.preventDefault();
      const step = e.shiftKey ? NUDGE_BIG : NUDGE;
      const moved = translateLayer(sel, dir[0] * step, dir[1] * step);
      if (moved !== sel) p.onCommit(layers.map((l) => (l === sel ? moved : l)));
      return;
    }
    if (e.key === "Escape") cancelAll();
    if (e.key === "Enter" && canFinish) finish();
  };

  // Live preview of the gesture in progress, built with the same code that will save it.
  const clicked = hover ? [...draft, hover] : draft;
  const draftLayer: Layer | null =
    tool === "freeform"
      ? buildFreeform(
          [...strokes, draft],
          { ...pen, strokeStyle: "dashed" },
          "draft"
        )
      : !gesture
        ? null
        : CLICK_TOOLS.has(tool)
          ? ({
              id: "draft",
              label: "",
              color: pen.color,
              strokeWidth: pen.width,
              strokeStyle: "dashed",
              ...(tool === "polygon" &&
              pen.fillPattern &&
              pen.fillPattern !== "none"
                ? { fillPattern: pen.fillPattern }
                : {}),
              ...(tool === "curve"
                ? { tool: "curve", points: clicked }
                : {
                    tool: "freeform",
                    strokes: [clicked],
                    closed: draft.length > 1,
                  }),
            } as Layer)
          : !isDrawingTool(tool) || tool === "text"
            ? null
            : buildLayer(
                tool,
                draft,
                { ...pen, strokeStyle: "dashed" },
                "draft",
                p.textContent
              );
  const selected = shownLayers.find((l) => l.id === p.selectedId);
  const halo: Layer | null =
    selected && layerVisible(selected)
      ? ({
          ...selected,
          color: "#facc15",
          strokeWidth: selected.strokeWidth * 3 + 4,
          strokeStyle: undefined,
          fillPattern: undefined,
          visible: true,
        } as Layer)
      : null;

  return (
    <div className="min-w-0 space-y-1">
      <div style={{ position: "relative" }}>
        <div
          ref={scrollRef}
          className={`overflow-auto rounded-md border bg-white ${active ? "border-primary ring-ring ring-2 ring-offset-1" : "border-border"}`}
          // The viewport keeps its 100%-zoom size; zooming scrolls inside it instead of growing it.
          style={{
            aspectRatio: `${width + 2 * gutter} / ${height}`,
            maxHeight: `${p.tall ? 82 : 70}vh`,
            // Auto margins centre a zoomed-out image yet keep a zoomed-in one fully scrollable.
            display: "flex",
          }}
          tabIndex={0}
          onKeyDown={onKey}
          onFocus={p.onActivate}
        >
          <svg
            ref={svgRef}
            viewBox={`${-gutter} 0 ${width + 2 * gutter} ${height}`}
            role="img"
            aria-label={view.description}
            className="mx-auto block"
            style={{
              width: `calc(min(100%, ${(p.tall ? 82 : 70) * aspect}vh) * ${p.zoom / 100})`,
              aspectRatio: `${width + 2 * gutter} / ${height}`,
              margin: "auto",
              flexShrink: 0,
              touchAction: "none",
              userSelect: "none",
              cursor:
                moving ||
                (!readOnly && (overSelected || (p.moveSelected && !!selected)))
                  ? "move"
                  : readOnly || tool === "select"
                    ? "default"
                    : tool === "pan"
                      ? "grab"
                      : "crosshair",
            }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={(e) => {
              if (stray(e)) return;
              release(e);
              setMoving(null);
              cancelDraft();
            }}
            onDoubleClick={() => {
              if (CLICK_TOOLS.has(tool) && draft.length) finishDraft();
            }}
          >
            <defs>
              {shownLayers.map((l) => (
                <LayerPattern
                  key={l.id}
                  layer={l}
                  id={`${uid}${l.id}`}
                  scale={scale}
                />
              ))}
              {draftLayer && (
                <LayerPattern
                  layer={draftLayer}
                  id={`${uid}draft`}
                  scale={scale}
                />
              )}
            </defs>
            {(savedUri || outline?.asset === view.asset) && (
              <image
                href={savedUri ?? outline?.uri}
                width={width}
                height={height}
              />
            )}
            {halo && (
              <g opacity={0.55}>
                <LayerShape
                  layer={halo}
                  width={width}
                  height={height}
                  patternId=""
                />
              </g>
            )}
            {shownLayers.map((l) => (
              <LayerShape
                key={l.id}
                layer={l}
                width={width}
                height={height}
                patternId={`${uid}${l.id}`}
              />
            ))}
            {draftLayer && (
              <LayerShape
                layer={draftLayer}
                width={width}
                height={height}
                patternId={`${uid}draft`}
              />
            )}
            {markers.map((m) => {
              const layer = shownLayers.find((l) => l.id === m.id);
              const cx = m.side === "left" ? -gutter / 2 : width + gutter / 2;
              const cy = m.y * height;
              const r = gutter * 0.32;
              return (
                <g
                  key={m.id}
                  style={{ cursor: "pointer" }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    p.onActivate();
                    p.onSelect(m.id === p.selectedId ? null : m.id);
                  }}
                >
                  <line
                    x1={m.side === "left" ? 0 : width}
                    y1={cy}
                    x2={m.anchor.x * width}
                    y2={m.anchor.y * height}
                    stroke={layer?.color}
                    strokeWidth={scale * 1.5}
                    strokeDasharray={`${scale * 4} ${scale * 4}`}
                    opacity={0.7}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={layer?.color}
                    stroke={m.id === p.selectedId ? "#facc15" : "white"}
                    strokeWidth={scale * 3}
                  />
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={r * 1.2}
                    fontWeight="bold"
                    fill="white"
                    fontFamily="sans-serif"
                  >
                    {m.number}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        {p.overlay}
      </div>
      {/* The view's name, small, under the image. */}
      {p.caption && (
        <p
          className={`text-muted-foreground text-xs ${active ? "font-semibold" : ""}`}
        >
          {p.caption}
        </p>
      )}
    </div>
  );
}
