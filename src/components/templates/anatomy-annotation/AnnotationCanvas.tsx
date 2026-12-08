import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { LayerList } from "./LayerList";
import {
  moveLayer,
  removeLayer,
  renameLayer,
  setAllVisible,
  toggleLayer,
} from "./layers";
import {
  composeDocument,
  DEFAULT_PEN,
  effectiveTool,
  isDrawingTool,
  emptyView,
  nextZoom,
  penFromPreset,
  pushHistory,
  type AnnotationDocument,
  type Layer,
  LAYOUTS,
  type Layout,
  type Pen,
  type UiTool,
} from "./model";
import { layoutMode, phoneTool, type LayoutMode } from "./phone";
import { SYMBOL_SETS } from "./symbolData";
import { Toolbar, type ToolbarProps } from "./Toolbar";
import { TEMPLATE_AREA } from "./templateAreas";
import { AREA_LABEL, TEMPLATE_LABEL } from "./labels";
import { loadOutlineUri, outlineText } from "./svgLoader";
import {
  findView,
  orderViews,
  partnerOf,
  templatesByArea,
  viewsOfTemplate,
  type AnatomyView,
} from "./templates";
import { ViewCanvas, type DraftControls, type DraftState } from "./ViewCanvas";

interface History {
  past: (readonly Layer[])[];
  future: (readonly Layer[])[];
}
const NO_HISTORY: History = { past: [], future: [] };
const NO_LAYERS: readonly Layer[] = [];

interface Props {
  doc: AnnotationDocument | null;
  /** Views enabled when nothing is stored yet. */
  defaultViews: readonly string[];
  /** Layout used when nothing is stored yet. */
  defaultLayout: Layout;
  /** Templates "Add view" offers; all when omitted. */
  pickable?: readonly string[];
  readOnly: boolean;
  /** null means "no marks anywhere": the answer is cleared rather than storing empty views. */
  onChange: (doc: AnnotationDocument | null) => void;
}

/**
 * Multi-view drawing: view chips, a 1/2/3-up layout, one canvas per enabled view and ONE shared
 * toolbar that acts on the active canvas. Marks and undo history live per view; which views
 * are enabled and the layout are kept here and stored with the marks.
 */
export function AnnotationCanvas({
  doc,
  defaultViews,
  defaultLayout,
  pickable,
  readOnly,
  onChange,
}: Props) {
  const [enabledState, setEnabled] = useState<string[]>(() =>
    doc ? doc.views.map((v) => v.background.imageId) : [...defaultViews]
  );
  const [layoutState, setLayout] = useState<Layout>(
    // Reading opens on every view; editing on the builder default (single view unless set).
    readOnly ? 2 : defaultLayout
  );
  const [activeId, setActiveId] = useState("");
  const [toolState, setTool] = useState<UiTool>("freeform");
  const [lockedState, setLocked] = useState(false);
  const [pen, setPen] = useState<Pen>(DEFAULT_PEN);
  const [stamp, setStamp] = useState("");
  const [textContent, setTextContent] = useState("");
  const [zooms, setZooms] = useState<Record<string, number>>({});
  const [showMarkers, setShowMarkers] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewLocked, setViewLocked] = useState(false);
  const [moveMode, setMoveMode] = useState(false);
  const draftControls = useRef<DraftControls | null>(null);
  const [draftState, setDraftState] = useState<DraftState>({
    canFinish: false,
    canCancel: false,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const [nativeFs, setNativeFs] = useState(false);
  const [overlayFs, setOverlayFs] = useState(false);
  const fullscreen = nativeFs || overlayFs;
  const [mode, setMode] = useState<LayoutMode>("narrow");
  // The compact phone toolbar is used at every width; `mode` still sizes the header and spacing.
  const phone = !readOnly;
  // The phone bar has no select, pan or lock: a drawing tool is always active.
  const tool = phone ? phoneTool(toolState) : toolState;
  const locked = phone ? false : lockedState;
  // Dropping the selection also ends Move mode, so the next selection starts in plain drawing.
  const selectMark = (id: string | null) => {
    setSelectedId(id);
    if (!id) setMoveMode(false);
  };
  const activeChip = useRef<HTMLButtonElement>(null);
  const [history, setHistory] = useState<Record<string, History>>({});

  useEffect(() => {
    const sync = () =>
      setNativeFs(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  // The overlay has no native Esc, so close it here first (capture phase) and keep the host's own
  // Esc handler (which would close the whole form) from also firing.
  useEffect(() => {
    if (!overlayFs) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // An open clear confirmation takes this Escape (it cancels itself).
      if (document.querySelector("[data-anno-confirm]")) return;
      e.stopPropagation();
      setOverlayFs(false);
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [overlayFs]);
  // Native Fullscreen API where it exists; iPhone Safari has none, so fall back to an overlay.
  // Nothing is remounted or rescaled: marks are stored in image coordinates.
  const toggleFullscreen = () => {
    if (overlayFs) {
      if (document.fullscreenElement) void document.exitFullscreen();
      return setOverlayFs(false);
    }
    if (document.fullscreenElement === rootRef.current)
      return void document.exitFullscreen();
    const el = rootRef.current;
    if (!el?.requestFullscreen) return setOverlayFs(true);
    el.requestFullscreen().catch(() => setOverlayFs(true));
    // Some embedded browsers neither enter nor reject: if nothing happened, use the overlay.
    setTimeout(() => {
      if (document.fullscreenElement !== el) setOverlayFs(true);
    }, 400);
  };

  // Read-only readback shows exactly what was stored; filling edits local choices.
  const enabledIds =
    readOnly && doc ? doc.views.map((v) => v.background.imageId) : enabledState;
  const layout = layoutState;
  const shown = enabledIds.flatMap((id) => {
    const view = findView(id);
    return view ? [view] : [];
  });
  const layersOf = (id: string): readonly Layer[] =>
    doc?.views.find((v) => v.background.imageId === id)?.layers ?? NO_LAYERS;
  const label = (v: AnatomyView) => v.label;
  const active = shown.find((v) => v.id === activeId) ?? shown[0];
  // The toolbar goes to a left column by the component's own width: the form column is narrower
  // than the window, so a viewport query would be wrong.
  // Attach the size watcher when the element mounts (a callback ref): an effect can run before
  // the root exists (the component renders nothing until it has a view) and then never re-attach.
  const watchRef = useRef<ResizeObserver | null>(null);
  const setRoot = useCallback((el: HTMLDivElement | null) => {
    rootRef.current = el;
    watchRef.current?.disconnect();
    watchRef.current = null;
    if (!el) return;
    setMode(layoutMode(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([e]) =>
      setMode(layoutMode(e.contentRect.width))
    );
    ro.observe(el);
    watchRef.current = ro;
  }, []);
  useEffect(() => {
    activeChip.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active?.id]);

  /** The outline saved with the answer for this view, if any: markup plus the size it was drawn at. */
  const savedOutline = (id: string) => {
    const bg = doc?.views.find((x) => x.background.imageId === id)?.background;
    return bg?.svg ? bg : undefined;
  };
  const store = (
    ids: readonly string[],
    lay: Layout,
    layersFor: (id: string) => readonly Layer[]
  ) =>
    onChange(
      composeDocument(
        lay,
        ids.flatMap((id) => {
          const view = findView(id);
          if (!view) return [];
          // Keep the outline the marks were drawn on: the one already saved, else the bundled
          // file as loaded now (a view with marks was shown, so its markup is in memory).
          const saved = savedOutline(id);
          if (saved) return [{ background: saved, layers: layersFor(id) }];
          const base = emptyView(view).background;
          const svg = outlineText(view.asset);
          return [
            {
              background: svg ? { ...base, svg } : base,
              layers: layersFor(id),
            },
          ];
        })
      )
    );
  const commit = (id: string, layers: readonly Layer[]) => {
    setHistory((h) => {
      const cur = h[id] ?? NO_HISTORY;
      return {
        ...h,
        [id]: { past: pushHistory(cur.past, layersOf(id)), future: [] },
      };
    });
    store(enabledIds, layout, (v) => (v === id ? layers : layersOf(v)));
  };
  const step = (id: string, from: "past" | "future") => {
    const cur = history[id] ?? NO_HISTORY;
    const target = cur[from];
    if (!target.length) return;
    const now = layersOf(id);
    const next = from === "past" ? target[target.length - 1] : target[0];
    setHistory((h) => ({
      ...h,
      [id]:
        from === "past"
          ? { past: cur.past.slice(0, -1), future: [now, ...cur.future] }
          : { past: pushHistory(cur.past, now), future: cur.future.slice(1) },
    }));
    store(enabledIds, layout, (v) => (v === id ? next : layersOf(v)));
  };

  const setViews = (next: string[]) => {
    const ordered = orderViews(next);
    setEnabled(ordered);
    store(ordered, layout, layersOf);
  };
  const addView = (id: string) => {
    if (!enabledState.includes(id)) setViews([...enabledState, id]);
    setActiveId(id);
  };
  const pickLayout = (next: Layout) => {
    setLayout(next);
    if (!readOnly) store(enabledIds, next, layersOf);
  };

  const pickTool = (next: UiTool) => {
    setTool(next);
    setStamp("");
    setPen((p) => ({ ...p, label: "" }));
  };
  const pickStamp = (id: string) => {
    setStamp(id);
    const preset = SYMBOL_SETS.flatMap((s) => s.presets).find(
      (s) => s.id === id
    );
    if (!preset) return;
    setTool(preset.tool);
    setPen((p) => penFromPreset({ ...preset, label: preset.label }, p));
  };
  const zoomOf = (id: string) => zooms[id] ?? 100;
  const zoomTo = (action: "in" | "out" | "fit") => {
    if (!active) return;
    setZooms((z) => ({
      ...z,
      [active.id]: action === "fit" ? 100 : nextZoom(zoomOf(active.id), action),
    }));
  };

  if (!active) return null;
  const activeLayers = layersOf(active.id);
  const markSelected = phone && activeLayers.some((l) => l.id === selectedId);
  const moving = markSelected && moveMode;
  const cur = history[active.id] ?? NO_HISTORY;
  const edit = (
    change: (d: { layers: readonly Layer[] }) => { layers: readonly Layer[] }
  ) => commit(active.id, change({ layers: activeLayers }).layers);
  const sideText = (side: "od" | "os" | "right" | "left") =>
    ({ od: "OD", os: "OS", right: "R", left: "L" })[side];
  const tabLabel = (v: AnatomyView) => `${label(v)} (${layersOf(v.id).length})`;

  const toolbar: ToolbarProps = {
    readOnly,
    tool,
    stamp,
    onTool: pickTool,
    onStamp: pickStamp,
    locked,
    onToggleLock: () => setLocked((l) => !l),
    pen,
    onPen: (patch) => setPen((p) => ({ ...p, ...patch })),
    textContent,
    onText: setTextContent,
    canUndo: cur.past.length > 0,
    canRedo: cur.future.length > 0,
    canClear: activeLayers.length > 0,
    onUndo: () => step(active.id, "past"),
    onRedo: () => step(active.id, "future"),
    onClear: () => commit(active.id, []),
    zoom: zoomOf(active.id),
    onZoom: zoomTo,
    showMarkers,
    onToggleMarkers: () => setShowMarkers((s) => !s),
    eyeView: TEMPLATE_AREA[active.group] === "eye",
    phone,
    viewLocked,
    onToggleViewLock: () => setViewLocked((v) => !v),
    markSelected,
    moveMode: moving,
    // Un-pressing Move is "done": it also drops the selection.
    onToggleMove: () => (moving ? selectMark(null) : setMoveMode(true)),
    // Done: finishes a shape in progress, otherwise puts the drawing tool down.
    canFinish: draftState.canFinish || isDrawingTool(tool),
    canCancel: draftState.canCancel,
    onFinish: () =>
      draftState.canFinish
        ? draftControls.current?.finish()
        : pickTool("select"),
    onCancel: () => draftControls.current?.cancel(),
    viewName: label(active),
    markCount: activeLayers.length,
  };
  const partner = partnerOf(active.id);
  const pair =
    partner && !enabledState.includes(partner.id)
      ? findView(partner.id)
      : undefined;
  // partner.side is the active view's side; the add button names the other one.
  const eye = /-o[ds](?=-|$)/.test(active.id);
  const other =
    partner?.side === "right" ? (eye ? "os" : "left") : eye ? "od" : "right";
  const fsLabel = fullscreen ? "Exit full screen" : "Full screen";

  // From the views list: make it active and, when all views are shown, scroll it into sight.
  const pickView = (id: string) => {
    setActiveId(id);
    rootRef.current
      ?.querySelector(`[data-view-id="${id}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  // Numbered view chips: in the header beside Add view, or on their own row on phones.
  const chips = (
    <div
      role="group"
      aria-label="Views"
      className="flex min-w-0 items-center gap-1 overflow-x-auto"
      style={{ whiteSpace: "nowrap" }}
    >
      {shown.map((v, i) => {
        const isActive = v.id === active.id;
        const full = tabLabel(v);
        return (
          <Button
            key={v.id}
            ref={isActive ? activeChip : undefined}
            type="button"
            size="sm"
            variant={isActive ? "default" : "outline"}
            className="shrink-0"
            aria-pressed={isActive}
            title={full}
            aria-label={full}
            onClick={() => setActiveId(v.id)}
          >
            {i + 1}
          </Button>
        );
      })}
    </div>
  );

  // Read mode with all views: each view lists its own marks under its image.
  const listPerView = readOnly && layout === 2;
  const marksList = (v: AnatomyView) => (
    <LayerList
      layers={layersOf(v.id)}
      view={`${shown.findIndex((x) => x.id === v.id) + 1}. ${label(v)}`}
      selectedId={selectedId}
      readOnly={readOnly}
      onSelect={selectMark}
      onDeselect={() => selectMark(null)}
      onRename={(id, l) => edit((d) => renameLayer(d, id, l))}
      onToggle={(id) => edit((d) => toggleLayer(d, id))}
      onRemove={(id) => {
        if (selectedId === id) selectMark(null);
        edit((d) => removeLayer(d, id));
      }}
      onMove={(id, dir) => edit((d) => moveLayer(d, id, dir))}
      onShowAll={(visible) => edit((d) => setAllVisible(d, visible))}
    />
  );
  return (
    <div
      ref={setRoot}
      className={`space-y-2 ${overlayFs ? "bg-background fixed inset-0 z-50 overflow-auto p-4" : nativeFs ? "bg-background overflow-auto p-4" : ""}`}
    >
      <div
        className={`flex items-center justify-between gap-2 ${fullscreen ? "bg-background sticky top-0 z-20 py-1" : ""}`}
      >
        {/* "N views" opens a numbered list; tapping a name switches to that view. */}
        <ViewsList
          views={shown.map((v) => ({
            id: v.id,
            name: tabLabel(v),
            label: label(v),
            count: layersOf(v.id).length,
          }))}
          activeId={active.id}
          onPick={pickView}
        />
        {/* Show the active view only, or all views (two per row). Also in read mode. */}
        {
          <ToggleGroup
            variant="outline"
            size="sm"
            className="mr-auto"
            aria-label="Views shown"
            value={[String(layout)]}
            onValueChange={(next) => {
              const n = LAYOUTS.find((l) => String(l) === next[0]);
              if (n) pickLayout(n);
            }}
          >
            <ToggleGroupItem
              value="1"
              title="Show one view"
              aria-label="Show one view"
            >
              1
            </ToggleGroupItem>
            <ToggleGroupItem
              value="2"
              disabled={shown.length < 2}
              title={`Show all ${shown.length} views`}
              aria-label={`Show all ${shown.length} views`}
            >
              N
            </ToggleGroupItem>
          </ToggleGroup>
        }
        <div className="flex min-w-0 items-center gap-2">
          {mode !== "phone" && chips}
          {!readOnly && (
            <ViewPicker
              enabled={enabledState}
              pickable={pickable}
              onPick={addView}
              compact={mode === "phone"}
            />
          )}
          {/* Quick-add the other side of the active view (OD↔OS, right↔left). */}
          {!readOnly && pair && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              title={`Add view: ${label(pair)}`}
              aria-label={`Add view: ${label(pair)}`}
              onClick={() => addView(pair.id)}
            >
              + {sideText(other)}
            </Button>
          )}
          <Button
            type="button"
            size="icon-sm"
            variant={fullscreen ? "default" : "outline"}
            title={fsLabel}
            aria-label={fsLabel}
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
          >
            {fullscreen ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </div>
      </div>
      <div className="space-y-2">
        <div className="min-w-0 space-y-2">
          {mode === "phone" && chips}
          <div
            className="grid gap-4"
            style={{
              // Two columns when they fit, one on narrow containers; extra views wrap into rows of two.
              gridTemplateColumns: `repeat(auto-fit, minmax(max(260px, calc(100% / ${layout} - 1rem)), 1fr))`,
            }}
          >
            {(layout === 1 ? [active] : shown).map((v) => {
              const keep = layersOf(v.id).length > 0 || enabledState.length < 2;
              const saved = savedOutline(v.id);
              return (
                <div key={v.id} data-view-id={v.id}>
                  {/* The toolbar sits right above the active view. Side by side, the other views get an
                      invisible copy of the same height so the images stay level. */}
                  {(v.id === active.id || mode !== "phone") && (
                    <div
                      className="mb-2"
                      style={
                        v.id === active.id
                          ? undefined
                          : { visibility: "hidden" }
                      }
                      aria-hidden={v.id !== active.id || undefined}
                    >
                      <Toolbar {...toolbar} />
                    </div>
                  )}
                  <ViewCanvas
                    view={
                      saved
                        ? { ...v, width: saved.width, height: saved.height }
                        : v
                    }
                    savedSvg={saved?.svg}
                    layers={layersOf(v.id)}
                    caption={tabLabel(v)}
                    overlay={
                      !readOnly && (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="outline"
                          className="absolute right-2 bottom-2 z-10"
                          aria-label={`Remove view: ${label(v)}`}
                          title={
                            keep
                              ? "Clear this view's marks before removing it (a drawing keeps at least one view)"
                              : `Remove view: ${label(v)}`
                          }
                          disabled={keep}
                          onClick={() =>
                            setViews(enabledState.filter((x) => x !== v.id))
                          }
                        >
                          <Trash2 />
                        </Button>
                      )
                    }
                    active={v.id === active.id}
                    readOnly={readOnly}
                    tool={moving ? "select" : effectiveTool(tool, locked)}
                    moveSelected={moving}
                    viewLocked={phone && viewLocked}
                    pen={pen}
                    textContent={textContent}
                    zoom={zoomOf(v.id)}
                    onZoomTo={(z) => setZooms((s) => ({ ...s, [v.id]: z }))}
                    showMarkers={showMarkers}
                    tall={fullscreen}
                    selectedId={selectedId}
                    onSelect={selectMark}
                    onControls={(c) => {
                      draftControls.current = c;
                    }}
                    onDraftState={setDraftState}
                    onActivate={() => setActiveId(v.id)}
                    onCommit={(layers) => commit(v.id, layers)}
                  />
                  {listPerView && marksList(v)}
                </div>
              );
            })}
          </div>
          {!listPerView && marksList(active)}
        </div>
      </div>
    </div>
  );
}

/** Small outline preview; loads only when mounted, so closed groups cost nothing. */
function Thumb({ asset }: { asset: string }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadOutlineUri(asset).then((u) => {
      if (!cancelled) setUri(u);
    });
    return () => {
      cancelled = true;
    };
  }, [asset]);
  return (
    <span className="border-border inline-flex size-11 shrink-0 items-center justify-center border bg-white">
      {uri && <img src={uri} alt="" className="max-h-10 max-w-10" />}
    </span>
  );
}

/** "Add view": every outline, grouped by body area and template, searchable, with thumbnails. */
function ViewPicker({
  enabled,
  pickable,
  onPick,
  compact,
}: {
  enabled: readonly string[];
  pickable?: readonly string[];
  onPick: (id: string) => void;
  /** Phone: icon only, so the header row fits a narrow card. */
  compact: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const q = query.trim().toLowerCase();
  const groups = templatesByArea()
    .map(({ area, templates }) => ({
      area,
      templates: templates
        .filter((tpl) => !pickable || pickable.includes(tpl))
        .flatMap((tpl) => {
          const tplLabel = TEMPLATE_LABEL[tpl] ?? tpl;
          const all = viewsOfTemplate(tpl);
          const hits =
            q && !tplLabel.toLowerCase().includes(q)
              ? all.filter((v) => v.label.toLowerCase().includes(q))
              : all;
          return hits.length ? [{ id: tpl, label: tplLabel, views: hits }] : [];
        }),
    }))
    .filter((g) => g.templates.length);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="outline"
          title="Add view"
          aria-label="Add view"
        >
          <Plus />
          {!compact && "Add view"}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-88 max-w-[90vw]"
        aria-label="Choose an outline"
      >
        <div className="relative mb-2">
          <Search className="text-muted-foreground absolute top-2.5 left-2 size-4" />
          <Input
            type="search"
            className="h-9 pl-8"
            aria-label="Search outlines"
            title="Search outlines"
            placeholder="Search outlines"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="max-h-80 overflow-auto">
          {groups.length === 0 && (
            <p className="text-muted-foreground text-sm">No outline matches</p>
          )}
          {groups.map((g) => (
            <div
              key={g.area}
              role="group"
              aria-label={AREA_LABEL[g.area]}
              className="mb-2"
            >
              <p className="text-muted-foreground text-xs font-semibold">
                {AREA_LABEL[g.area] ?? g.area}
              </p>
              {g.templates.map((tpl) => {
                const isOpen = !!q || expanded.includes(tpl.id);
                return (
                  <div key={tpl.id}>
                    <button
                      type="button"
                      className="hover:bg-muted w-full rounded px-1 py-1 text-left text-sm"
                      aria-expanded={isOpen}
                      title={tpl.label}
                      onClick={() =>
                        setExpanded((x) =>
                          x.includes(tpl.id)
                            ? x.filter((i) => i !== tpl.id)
                            : [...x, tpl.id]
                        )
                      }
                    >
                      {tpl.label} ({tpl.views.length})
                    </button>
                    {isOpen && (
                      <ul className="space-y-1 pl-2">
                        {tpl.views.map((v) => (
                          <li key={v.id}>
                            <button
                              type="button"
                              className="hover:bg-muted flex w-full items-center gap-2 rounded px-1 py-0.5 text-left text-sm disabled:opacity-50"
                              title={v.label}
                              disabled={enabled.includes(v.id)}
                              onClick={() => {
                                onPick(v.id);
                                setOpen(false);
                              }}
                            >
                              <Thumb asset={v.asset} />
                              <span>{v.label}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** "N views" button: a numbered list of the drawing's views; picking one makes it active. */
function ViewsList({
  views,
  activeId,
  onPick,
}: {
  views: { id: string; name: string; label: string; count: number }[];
  activeId: string;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="outline"
          title="Views in this drawing"
          aria-label="Views in this drawing"
        >
          {views.length} {views.length === 1 ? "view" : "views"}
          <ChevronDown />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-[60vh] w-72 max-w-[90vw] overflow-y-auto p-1"
        aria-label="Views in this drawing"
      >
        <ol className="flex flex-col">
          {views.map((v, i) => {
            const isActive = v.id === activeId;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  aria-pressed={isActive}
                  title={v.name}
                  className={`hover:bg-muted flex min-h-9 w-full items-center gap-2 rounded px-2 text-left text-sm ${isActive ? "bg-muted font-semibold" : ""}`}
                  onClick={() => {
                    onPick(v.id);
                    setOpen(false);
                  }}
                >
                  <span className="text-muted-foreground w-4">{i + 1}</span>
                  <span className="min-w-0 flex-1 py-1">{v.label}</span>
                  <span className="text-muted-foreground text-xs">
                    {v.count}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </PopoverContent>
    </Popover>
  );
}
