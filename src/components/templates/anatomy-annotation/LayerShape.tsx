import { layerVisible } from "./layers";
import {
  arrowHead,
  calloutLabel,
  smoothPath,
  tickSegments,
  type Layer,
} from "./model";

const PATTERN_SIZE = 22;

/** Pattern definitions for a layer's fill; one per layer so each takes the layer's own colour. */
export function LayerPattern({
  layer,
  id,
  scale,
}: {
  layer: Layer;
  id: string;
  scale: number;
}) {
  const kind = layer.fillPattern;
  if (!kind || kind === "none") return null;
  const size = PATTERN_SIZE * scale;
  const common = {
    stroke: layer.fillColor ?? layer.color,
    strokeWidth: scale * 1.5,
  };
  return (
    <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
      {kind === "lattice" ? (
        <>
          <line x1={0} y1={size / 2} x2={size} y2={size / 2} {...common} />
          <line x1={size / 2} y1={0} x2={size / 2} y2={size} {...common} />
        </>
      ) : (
        <>
          <line x1={0} y1={size} x2={size} y2={0} {...common} />
          {kind === "crosshatch" && (
            <line x1={0} y1={0} x2={size} y2={size} {...common} />
          )}
        </>
      )}
    </pattern>
  );
}

/**
 * One mark as SVG in image pixels. `scale` (image width / 1000) keeps pen widths and dashes
 * the same apparent size on every outline, whatever its intrinsic resolution.
 */
export function LayerShape({
  layer,
  width,
  height,
  patternId,
}: {
  layer: Layer;
  width: number;
  height: number;
  patternId: string;
}) {
  if (!layerVisible(layer)) return null;
  const scale = width / 1000;
  const sw = layer.strokeWidth * scale;
  const filled =
    layer.fillPattern && layer.fillPattern !== "none"
      ? `url(#${patternId})`
      : "none";
  const stroke = {
    stroke: layer.color,
    strokeWidth: sw,
    strokeLinecap: "round" as const,
    strokeLinejoin:
      layer.corner === "sharp" ? ("miter" as const) : ("round" as const),
    strokeDasharray:
      layer.strokeStyle === "dashed" ? `${sw * 3} ${sw * 2.5}` : undefined,
  };
  const px = (p: { x: number; y: number }) => `${p.x * width},${p.y * height}`;

  switch (layer.tool) {
    case "text":
      return (
        <text
          x={layer.point.x * width}
          y={layer.point.y * height}
          fontSize={layer.fontSize * scale}
          fill={layer.color}
          stroke="white"
          strokeWidth={sw}
          paintOrder="stroke"
          fontFamily="sans-serif"
        >
          {layer.text}
        </text>
      );
    case "line":
    case "arrow":
    case "callout": {
      const [a, b] = layer.points;
      const [barbA, barbB] =
        layer.tool === "line" ? [] : arrowHead(a, b, width, height);
      const label =
        layer.tool === "callout" ? calloutLabel(layer, width, height) : null;
      return (
        <g fill="none" {...stroke}>
          <line
            x1={a.x * width}
            y1={a.y * height}
            x2={b.x * width}
            y2={b.y * height}
          />
          {barbA && barbB && (
            <polyline
              points={`${barbA.x},${barbA.y} ${b.x * width},${b.y * height} ${barbB.x},${barbB.y}`}
            />
          )}
          {label && layer.tool === "callout" && (
            <text
              x={label.x}
              y={label.y}
              textAnchor={label.anchor}
              fontSize={layer.fontSize * scale}
              fill={layer.color}
              stroke="white"
              strokeWidth={sw}
              paintOrder="stroke"
              fontFamily="sans-serif"
            >
              {layer.text}
            </text>
          )}
          {layer.strokeStyle === "sutured" || layer.strokeStyle === "stapled"
            ? tickSegments(
                layer.points,
                layer.strokeStyle,
                false,
                width,
                height
              ).map(([x1, y1, x2, y2], i) => (
                <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
              ))
            : null}
        </g>
      );
    }
    case "rectangle": {
      const [a, b] = layer.points;
      const w = Math.abs(b.x - a.x) * width;
      const h = Math.abs(b.y - a.y) * height;
      const r = layer.corner === "sharp" ? 0 : Math.min(w, h) * 0.15;
      return (
        <rect
          x={Math.min(a.x, b.x) * width}
          y={Math.min(a.y, b.y) * height}
          width={w}
          height={h}
          rx={r}
          fill={filled}
          {...stroke}
        />
      );
    }
    case "circle":
      return (
        <ellipse
          cx={layer.center.x * width}
          cy={layer.center.y * height}
          rx={layer.radiusX * width}
          ry={layer.radiusY * height}
          fill={filled}
          {...stroke}
        />
      );
    case "curve":
    case "polygon":
    case "freeform": {
      const closed =
        layer.tool === "polygon" ||
        (layer.tool === "freeform" && !!layer.closed);
      const strokes =
        layer.tool === "freeform" ? layer.strokes : [layer.points];
      const tick =
        layer.strokeStyle === "sutured" || layer.strokeStyle === "stapled"
          ? layer.strokeStyle
          : null;
      return (
        <g>
          {strokes.map((pts, n) => {
            const d =
              layer.tool === "curve"
                ? smoothPath(pts, width, height)
                : `M${pts.map(px).join(" L")}` + (closed ? " Z" : "");
            return (
              <g key={n}>
                <path d={d} fill={closed ? filled : "none"} {...stroke} />
                {tick &&
                  tickSegments(pts, tick, closed, width, height).map(
                    ([x1, y1, x2, y2], i) => (
                      <line
                        key={i}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        {...stroke}
                      />
                    )
                  )}
              </g>
            );
          })}
        </g>
      );
    }
  }
}
