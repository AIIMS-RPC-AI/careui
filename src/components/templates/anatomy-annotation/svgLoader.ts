// Kept apart from templates.ts: `import.meta.glob` is a Vite feature, and templates.ts must stay
// runnable under `node --test`. Each outline is its own lazy chunk, loaded when the view is shown.
const loaders = import.meta.glob<string>("./svg/**/*.svg", {
  query: "?raw",
  import: "default",
});

const texts = new Map<string, string>();

/** The outline's raw SVG markup, cached once loaded. */
export async function loadOutlineText(asset: string): Promise<string | null> {
  const cached = texts.get(asset);
  if (cached) return cached;
  const load = loaders[`./svg/${asset}`];
  if (!load) return null;
  const text = await load();
  texts.set(asset, text);
  return text;
}

/** Markup of an outline already loaded (every shown view loads its own), for storing with the marks. */
export const outlineText = (asset: string): string | undefined =>
  texts.get(asset);

/** SVG markup as a data URI: no asset URL to resolve inside a federated remote, and same-origin for PNG export. */
export const svgUri = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export async function loadOutlineUri(asset: string): Promise<string | null> {
  const text = await loadOutlineText(asset);
  return text ? svgUri(text) : null;
}
