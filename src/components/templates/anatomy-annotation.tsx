import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { AnnotationCanvas } from "./anatomy-annotation/AnnotationCanvas";
import { AREA_LABEL, TEMPLATE_LABEL } from "./anatomy-annotation/labels";
import {
  DEFAULT_PEN,
  LAYOUTS,
  buildLayer,
  composeDocument,
  emptyView,
  type AnnotationDocument,
  type Layout,
} from "./anatomy-annotation/model";
import {
  DEFAULT_TEMPLATE,
  normalizeViews,
  templatesByArea,
  viewsOfTemplate,
} from "./anatomy-annotation/templates";

/** Synthetic starter drawing so the page is not empty: a ring and a note on the first view. */
function sampleDocument(): AnnotationDocument | null {
  const view = viewsOfTemplate(DEFAULT_TEMPLATE)[0];
  if (!view) return null;
  const ring = buildLayer(
    "circle",
    [
      { x: 0.4, y: 0.35 },
      { x: 0.6, y: 0.65 },
    ],
    { ...DEFAULT_PEN, label: "Sample finding (synthetic)" },
    "sample-1"
  );
  return ring
    ? composeDocument(1, [{ ...emptyView(view), layers: [ring] }])
    : null;
}

/** Anatomy annotation: a builder-style "Defaults" row, then a multi-view drawing. */
export function AnatomyAnnotationTemplate() {
  const [template, setTemplate] = React.useState(DEFAULT_TEMPLATE);
  const [defaultViews, setDefaultViews] = React.useState<string[]>(() =>
    normalizeViews(DEFAULT_TEMPLATE, [])
  );
  const [defaultLayout, setDefaultLayout] = React.useState<Layout>(1);
  const [doc, setDoc] = React.useState<AnnotationDocument | null>(
    sampleDocument
  );
  // Changing the defaults restarts the drawing, as a form author changing the question would.
  const [session, setSession] = React.useState(0);
  const restart = (next: () => void) => {
    next();
    setDoc(null);
    setSession((s) => s + 1);
  };
  const views = viewsOfTemplate(template);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="anatomy-template" className="text-sm font-medium">
          Anatomy template
        </label>
        <NativeSelect
          id="anatomy-template"
          value={template}
          onChange={(e) =>
            restart(() => {
              setTemplate(e.target.value);
              setDefaultViews(normalizeViews(e.target.value, []));
            })
          }
        >
          {templatesByArea().map(({ area, templates }) => (
            <optgroup key={area} label={AREA_LABEL[area] ?? area}>
              {templates.map((id) => (
                <option key={id} value={id}>
                  {TEMPLATE_LABEL[id] ?? id}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
        <Badge variant="neutral">{views.length} views</Badge>
      </div>
      <div
        role="group"
        aria-label="Defaults"
        className="flex flex-wrap items-center gap-2"
      >
        <span className="text-sm font-medium">Defaults</span>
        <ToggleGroup
          variant="outline"
          size="sm"
          multiple
          // Spaced, not joined: a joined group loses the left border of each wrapped row.
          spacing={1}
          className="flex-wrap"
          aria-label="Views enabled at the start"
          value={defaultViews}
          onValueChange={(next) =>
            restart(() => setDefaultViews(normalizeViews(template, next)))
          }
        >
          {views.map((v) => (
            <ToggleGroupItem key={v.id} value={v.id} title={v.label}>
              {v.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          variant="outline"
          size="sm"
          aria-label="Default layout"
          value={[String(defaultLayout)]}
          onValueChange={(next) =>
            restart(() =>
              setDefaultLayout(LAYOUTS.find((l) => String(l) === next[0]) ?? 1)
            )
          }
        >
          {LAYOUTS.map((n) => (
            <ToggleGroupItem key={n} value={String(n)}>
              {n}-up
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <Card className="p-4">
        <AnnotationCanvas
          key={`${template}-${session}`}
          doc={doc}
          defaultViews={defaultViews}
          defaultLayout={defaultLayout}
          readOnly={false}
          onChange={setDoc}
        />
      </Card>
    </div>
  );
}
