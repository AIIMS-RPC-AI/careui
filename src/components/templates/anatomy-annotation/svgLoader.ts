// Kept apart from templates.ts: `import.meta.glob` is a Vite feature, and templates.ts must stay
// runnable under `node --test`. Each outline is its own lazy chunk, loaded when the view is shown.
const loaders = import.meta.glob<string>("./svg/**/*.svg", {
  query: "?raw",
  import: "default",
});

/** The outline as a data URI: no asset URL to resolve inside a federated remote, and same-origin for PNG export. */
export async function loadOutlineUri(asset: string): Promise<string | null> {
  const load = loaders[`./svg/${asset}`];
  return load
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await load())}`
    : null;
}
