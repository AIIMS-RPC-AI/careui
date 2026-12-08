import type { Tool, UiTool } from "./model";

/** Component width (px) from which the toolbar becomes a left column. */
export const WIDE_PX = 720;
/**
 * Minimum supported phone width is 360px (CSS) of viewport; below that the row may wrap but must not
 * hide controls. The phone row is sized for the ~280px annotation card CARE gives a 360px screen.
 */
export const MIN_PHONE_VIEWPORT_PX = 360;
/** Below this component width (px) the editor gets the one-row phone toolbar. */
export const PHONE_PX = 480;

export type LayoutMode = "phone" | "narrow" | "wide";

/** Mode by the component's own width (the form column is narrower than the window). */
export const layoutMode = (width: number): LayoutMode =>
  width >= WIDE_PX ? "wide" : width < PHONE_PX ? "phone" : "narrow";

/** Entries of the phone tool list, in order; "stamp" opens the stamp list instead of picking a tool. */
export const PHONE_TOOLS: readonly (Tool | "stamp")[] = [
  "freeform",
  "line",
  "arrow",
  "curve",
  "circle",
  "rectangle",
  "polygon",
  "stamp",
  "text",
  "callout",
];

/** The phone bar has no select or pan: a drawing tool is always active. */
export const phoneTool = (tool: UiTool): UiTool =>
  tool === "select" || tool === "pan" ? "freeform" : tool;
