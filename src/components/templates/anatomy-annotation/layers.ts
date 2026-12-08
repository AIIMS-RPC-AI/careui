/**
 * Pure operations behind the layer list and the gutter markers. Numbers are positions in the
 * stored `layers` array (1-based, hidden layers included), so a mark keeps its number until
 * the list is reordered or an earlier mark is deleted, as in EMR.
 */
import type { Layer, Point } from "./model";

/** Anything that carries layers: one drawn view. */
type WithLayers = { layers: readonly Layer[] };

export const layerVisible = (layer: Layer): boolean => layer.visible !== false;

const withLayers = <T extends WithLayers>(
  doc: T,
  layers: readonly Layer[]
): T => ({
  ...doc,
  layers,
});

const mapLayer = <T extends WithLayers>(
  doc: T,
  id: string,
  change: (layer: Layer) => Layer
): T =>
  doc.layers.some((l) => l.id === id)
    ? withLayers(
        doc,
        doc.layers.map((l) => (l.id === id ? change(l) : l))
      )
    : doc;

export const renameLayer = <T extends WithLayers>(
  doc: T,
  id: string,
  label: string
): T => mapLayer(doc, id, (l) => ({ ...l, label: label.trim() }));

export const toggleLayer = <T extends WithLayers>(doc: T, id: string): T =>
  mapLayer(doc, id, (l) => ({ ...l, visible: !layerVisible(l) }));

export const setAllVisible = <T extends WithLayers>(
  doc: T,
  visible: boolean
): T =>
  withLayers(
    doc,
    doc.layers.map((l) => ({ ...l, visible }))
  );

export const removeLayer = <T extends WithLayers>(doc: T, id: string): T =>
  withLayers(
    doc,
    doc.layers.filter((l) => l.id !== id)
  );

/** Swap a layer with its neighbour; a no-op at either end. */
export function moveLayer<T extends WithLayers>(
  doc: T,
  id: string,
  direction: "up" | "down"
): T {
  const from = doc.layers.findIndex((l) => l.id === id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= doc.layers.length) return doc;
  const next = [...doc.layers];
  [next[from], next[to]] = [next[to], next[from]];
  return withLayers(doc, next);
}

export interface Marker {
  id: string;
  number: number;
  side: "left" | "right";
  /** Gutter label height, 0..1 of the image height. */
  y: number;
  /** Where the leader line ends, normalized to the image. */
  anchor: Point;
}

function anchorOf(layer: Layer, left: boolean): Point {
  switch (layer.tool) {
    case "circle":
      return {
        x: layer.center.x + (left ? -layer.radiusX : layer.radiusX),
        y: layer.center.y,
      };
    case "text":
      return layer.point;
    case "arrow":
    case "callout":
      return layer.points[1];
    case "freeform":
      return layer.strokes[0][0];
    default:
      return layer.points[0];
  }
}

/**
 * Number markers for the left and right gutters, spaced so labels never overlap, each tied to
 * its mark by a leader. Port of EMR `layoutAnnotationMarkers`; hidden layers get none.
 */
export function layoutMarkers(
  layers: readonly Layer[],
  aspectRatio = 1
): Marker[] {
  const baseGap = 0.05 + 0.06 * Math.min(1, Math.max(0, aspectRatio - 0.5));
  const items = layers.flatMap((layer, index) => {
    if (!layerVisible(layer)) return [];
    const first = anchorOf(layer, true);
    const left = layer.tool === "text" || first.x < 0.5;
    const anchor = anchorOf(layer, left);
    return [{ id: layer.id, number: index + 1, left, anchor }];
  });
  const markers: Marker[] = [];
  for (const left of [true, false]) {
    const side = items
      .filter((item) => item.left === left)
      .sort((a, b) => a.anchor.y - b.anchor.y);
    if (!side.length) continue;
    const gap = Math.min(baseGap, 0.94 / side.length);
    const edge = Math.min(0.03, gap / 2);
    const ys = side.map((item) =>
      Math.min(1 - edge, Math.max(edge, item.anchor.y))
    );
    for (let i = 1; i < ys.length; i++)
      ys[i] = Math.max(ys[i], ys[i - 1] + gap);
    if (ys[ys.length - 1] > 1 - edge) {
      ys[ys.length - 1] = 1 - edge;
      for (let i = ys.length - 2; i >= 0; i--)
        ys[i] = Math.min(ys[i], ys[i + 1] - gap);
    }
    side.forEach((item, i) =>
      markers.push({
        id: item.id,
        number: item.number,
        side: left ? "left" : "right",
        y: ys[i],
        anchor: item.anchor,
      })
    );
  }
  return markers.sort((a, b) => a.number - b.number);
}
