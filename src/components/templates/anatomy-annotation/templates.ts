import { isLayout, type Layout } from "./model";
import { AREA_ORDER, TEMPLATE_AREA } from "./templateAreas";
import { ANATOMY_VIEWS, type AnatomyView } from "./templateData";

export type { AnatomyView };

/** Template ids in builder order; each is a set of outline views (e.g. OD/OS) the clinician can switch between. */
export const TEMPLATE_IDS: readonly string[] = [
  ...new Set(ANATOMY_VIEWS.map((view) => view.group)),
];

export const DEFAULT_TEMPLATE = TEMPLATE_IDS[0];

export const isTemplateId = (value: unknown): value is string =>
  typeof value === "string" && TEMPLATE_IDS.includes(value);

export const viewsOfTemplate = (template: string): AnatomyView[] =>
  ANATOMY_VIEWS.filter((view) => view.group === template);

export const findView = (viewId: string): AnatomyView | undefined =>
  ANATOMY_VIEWS.find((view) => view.id === viewId);

/**
 * The template a builder saved on the question, falling back to the default so an
 * unset or stale value (a template renamed in a later release) still renders.
 */
export function templateOf(
  styling: Record<string, unknown> | undefined
): string {
  const saved = styling?.anatomyTemplate;
  return isTemplateId(saved) ? saved : DEFAULT_TEMPLATE;
}

/** Templates grouped under their body area, areas and templates in picker order. */
export function templatesByArea(): { area: string; templates: string[] }[] {
  const byArea = new Map<string, string[]>(AREA_ORDER.map((a) => [a, []]));
  for (const id of TEMPLATE_IDS) {
    const area = TEMPLATE_AREA[id] ?? AREA_ORDER[0];
    byArea.get(area)?.push(id);
  }
  return [...byArea]
    .filter(([, templates]) => templates.length)
    .map(([area, templates]) => ({ area, templates }));
}

/** Views a stored selection may enable: only the template's own, in the saved order. */
export function normalizeViews(template: string, ids: unknown): string[] {
  const all = viewsOfTemplate(template).map((v) => v.id);
  const wanted: unknown[] = Array.isArray(ids) ? ids : [];
  const kept = [...new Set(wanted)].filter((id): id is string =>
    all.includes(id as string)
  );
  return kept.length ? orderViews(kept) : all.slice(0, 1);
}

/** The views a builder saved to start enabled; stale or empty falls back to the template's first view. */
export const defaultViewsOf = (
  styling: Record<string, unknown> | undefined
): string[] => normalizeViews(templateOf(styling), styling?.defaultViews);

/** Saved default layout, 1 when unset or not 1 or 2. */
export function layoutOf(styling: Record<string, unknown> | undefined): Layout {
  const saved = styling?.layout;
  return isLayout(saved) ? saved : 1;
}

/** Changing template resets the default views to that template's first view. */
export const withTemplate = (
  styling: Record<string, unknown> | undefined,
  template: string
): Record<string, unknown> => ({
  ...styling,
  anatomyTemplate: template,
  defaultViews: normalizeViews(template, []),
});

/** Tick or untick one default view; the last remaining view cannot be unticked. */
export function toggleDefaultView(
  styling: Record<string, unknown> | undefined,
  viewId: string
): Record<string, unknown> {
  const template = templateOf(styling);
  const current = defaultViewsOf(styling);
  const next = current.includes(viewId)
    ? current.filter((id) => id !== viewId)
    : [...current, viewId];
  if (!next.length) return { ...styling, defaultViews: current };
  return { ...styling, defaultViews: normalizeViews(template, next) };
}

const SIDE_SWAPS: readonly [RegExp, string, "right" | "left"][] = [
  [/-od(?=-|$)/, "-os", "right"],
  [/-os(?=-|$)/, "-od", "left"],
  [/(^|-)right(?=-|$)/, "$1left", "right"],
  [/(^|-)left(?=-|$)/, "$1right", "left"],
];

/** The other side's outline of a paired view (OD↔OS, right↔left), or undefined for unpaired views. */
export function partnerOf(
  viewId: string
): { id: string; side: "right" | "left" } | undefined {
  for (const [pattern, swap, side] of SIDE_SWAPS) {
    if (!pattern.test(viewId)) continue;
    const id = viewId.replace(pattern, swap);
    return findView(id) ? { id, side } : undefined;
  }
  return undefined;
}

/**
 * Laterality placement: when both sides of a pair are enabled they sit together, right (OD)
 * then left (OS), so 2-up shows them side by side in the usual chart order. Pairs come first,
 * unpaired views after them; each group keeps the order its members were first seen in.
 */
export function orderViews(ids: readonly string[]): string[] {
  return viewBlocks(ids).flat();
}

/** Ordered units: a laterality pair [right, left] or a single view, pairs first. */
function viewBlocks(ids: readonly string[]): string[][] {
  const pairs: string[][] = [];
  const singles: string[][] = [];
  const done = new Set<string>();
  for (const id of ids) {
    if (done.has(id)) continue;
    done.add(id);
    const p = partnerOf(id);
    if (!p || !ids.includes(p.id)) singles.push([id]);
    else {
      done.add(p.id);
      pairs.push(p.side === "right" ? [id, p.id] : [p.id, id]);
    }
  }
  return [...pairs, ...singles];
}

/**
 * Templates "Add view" may offer: the question's own template (a "Fundus drawing" question offers
 * fundus outlines) plus any the builder ticked in `allowedTemplates`; unknown ids are dropped.
 */
export function pickableTemplatesOf(
  styling: Record<string, unknown> | undefined
): string[] {
  const own = templateOf(styling);
  const extra = Array.isArray(styling?.allowedTemplates)
    ? styling.allowedTemplates
    : [];
  return TEMPLATE_IDS.filter((id) => id === own || extra.includes(id));
}

/** Tick or untick one extra template "Add view" may offer; the question's own template stays. */
export function toggleAllowedTemplate(
  styling: Record<string, unknown> | undefined,
  template: string
): Record<string, unknown> {
  const own = templateOf(styling);
  const extra = pickableTemplatesOf(styling).filter((id) => id !== own);
  const next = extra.includes(template)
    ? extra.filter((id) => id !== template)
    : [...extra, template];
  return { ...styling, allowedTemplates: next };
}
