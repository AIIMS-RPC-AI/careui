import type { FillPattern, StrokeStyle, UiTool } from "./model";

/** Plain-English strings (careui has no i18n); taken from the plugin's en.json. */
export const TOOL_LABEL: Record<UiTool, string> = {
  select: "Select",
  pan: "Pan",
  freeform: "Freehand",
  line: "Line",
  arrow: "Arrow",
  callout: "Callout",
  curve: "Curve",
  circle: "Circle / ellipse",
  rectangle: "Rectangle",
  polygon: "Polygon",
  text: "Text",
};

export const CORNER_LABEL = {
  round: "Rounded corners",
  sharp: "Sharp corners",
} as const;

export const STROKE_LABEL: Record<StrokeStyle, string> = {
  solid: "Solid",
  dashed: "Dashed",
  sutured: "Sutured (ticks)",
  stapled: "Stapled",
};

export const FILL_LABEL: Record<FillPattern, string> = {
  none: "No fill",
  hatch: "Hatch",
  crosshatch: "Crosshatch",
  lattice: "Lattice (#)",
};

// <generated:templates> scripts/sync-emr-anatomy.mjs (in vg_annotation_fe) rewrites this block
export const TEMPLATE_LABEL: Record<string, string> = {
  "eye-external": "External eye",
  "anterior-segment": "Anterior segment",
  cornea: "Cornea",
  lens: "Lens",
  retina: "Retina (fundus)",
  "optic-disc": "Optic disc",
  oct: "OCT",
  "ocular-motility": "Ocular motility",
  "skull-brain": "Skull and brain",
  "neuro-spine": "Neuro and spine",
  "head-scalp": "Head and scalp",
  "whole-body": "Whole body",
  "globe-orbit": "Globe and orbit",
  face: "Face",
  neck: "Neck",
  ent: "ENT",
  "ent-head-neck": "ENT head and neck",
  "dental-oral": "Dental and oral",
  "endocrine-neck": "Endocrine neck",
  neurological: "Neurological",
  back: "Back",
  thorax: "Thorax",
  cardiothoracic: "Cardiothoracic",
  vascular: "Vascular",
  organs: "Organs",
  abdomen: "Abdomen",
  "gi-tract": "GI tract",
  pelvis: "Pelvis",
  "genital-perineal": "Genital and perineal",
  gynaecology: "Gynaecology",
  obstetric: "Obstetric",
  "upper-limbs": "Upper limbs",
  hands: "Hands",
  "lower-limbs": "Lower limbs",
  feet: "Feet",
  "bony-joints": "Bony joints",
  skeleton: "Skeleton",
  burns: "Burns",
  "wound-procedure": "Wound and procedure",
  paediatric: "Paediatric",
  "paediatric-surgery": "Paediatric surgery",
  neonatal: "Neonatal",
  anaesthesia: "Anaesthesia",
};

/** Body-area heading for each area id in templateAreas.ts. */
export const AREA_LABEL: Record<string, string> = {
  eye: "Eye",
  head: "Head and neck",
  brain: "Brain and spine",
  chest: "Chest and abdomen",
  pelvis: "Pelvis and reproductive",
  limbs: "Limbs, joints and skeleton",
  body: "Whole body, burns and wounds",
  child: "Paediatric and neonatal",
  anaes: "Anaesthesia",
};
// </generated:templates>

export const colourLabel = (id: string) =>
  id.charAt(0).toUpperCase() + id.slice(1);
