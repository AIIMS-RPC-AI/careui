import React from "react";

import { AnatomyAnnotationTemplate } from "./anatomy-annotation";
import { DentalChartTemplate } from "./dental-chart";
import { DiagnosisTemplate } from "./diagnosis";
import { MedicationRequestTemplate } from "./medication-request";

export interface TemplateDef {
  /** Stable id used as the URL hash, e.g. `template-medication-request`. */
  id: string;
  title: string;
  description: string;
  /** Path to the source file in the repo. */
  source: string;
  component: React.ComponentType;
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: "template-dental-chart",
    title: "Dental Chart",
    description:
      "An interactive odontogram for recording tooth and surface findings across visits, dentitions, and treatment statuses.",
    source: "src/components/templates/dental-chart.tsx",
    component: DentalChartTemplate,
  },
  {
    id: "template-medication-request",
    title: "Medication Request",
    description:
      "An editable prescription grid built on the Data Table organism. Supports tapering doses, per-row notes, instructions, templates, and medication history. On mobile: a searchable list, full-height card and bottom drawers.",
    source: "src/components/templates/medication-request.tsx",
    component: MedicationRequestTemplate,
  },
  {
    id: "template-diagnosis",
    title: "Diagnosis",
    description:
      "An editable list of a patient's diagnoses for one encounter, aligned with FHIR Condition. A keyboard-first Data Table on desktop; a searchable list, full-height card and bottom drawers on mobile.",
    source: "src/components/templates/diagnosis.tsx",
    component: DiagnosisTemplate,
  },
  {
    id: "template-anatomy-annotation",
    title: "Anatomy Annotation",
    description:
      "Draw findings on an anatomy outline: fundus, cornea, lens, optic disc, head and spine views. Freehand, shapes, callouts, clinical stamps, numbered markers and a mark list; the drawing is stored as JSON in normalized coordinates.",
    source: "src/components/templates/anatomy-annotation.tsx",
    component: AnatomyAnnotationTemplate,
  },
];

export function getTemplateById(id: string) {
  return TEMPLATES.find((template) => template.id === id);
}
