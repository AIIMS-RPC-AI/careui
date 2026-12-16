import React from "react";
import { type ComponentDoc } from "@/lib/types";
import { Vas } from "@/components/ui/vas";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";

function PainPreview() {
  const [value, setValue] = React.useState<number | null>(null);
  return (
    <Field className="mx-auto w-full max-w-md">
      <FieldLabel id="vas-pain-label">Pain right now</FieldLabel>
      <Vas
        aria-labelledby="vas-pain-label"
        min={0}
        max={10}
        step={0.5}
        majorInterval={1}
        minorInterval={0.5}
        anchors={{ min: "No pain", max: "Worst pain imaginable" }}
        formatValue={(v) => `${v} out of 10`}
        value={value}
        onValueChange={setValue}
      />
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={value === null}
        onClick={() => setValue(null)}
      >
        Clear
      </Button>
    </Field>
  );
}

function ThermometerPreview() {
  const [value, setValue] = React.useState<number | null>(72);
  return (
    <Field className="mx-auto w-fit">
      <FieldLabel id="vas-health-label">Your health today</FieldLabel>
      <Vas
        aria-labelledby="vas-health-label"
        orientation="vertical"
        min={0}
        max={100}
        majorInterval={10}
        minorInterval={5}
        anchors={{
          min: "The worst health you can imagine",
          max: "The best health you can imagine",
        }}
        formatValue={(v) => `${v} out of 100`}
        value={value}
        onValueChange={setValue}
      />
    </Field>
  );
}

function LinePreview() {
  const [value, setValue] = React.useState<number | null>(null);
  return (
    <Field className="mx-auto w-full max-w-md">
      <FieldLabel id="vas-line-label">Mark how bad the itching is</FieldLabel>
      <Vas
        aria-labelledby="vas-line-label"
        majorInterval={0}
        showValue={false}
        anchors={{ min: "No itch", max: "Worst itch imaginable" }}
        value={value}
        onValueChange={setValue}
      />
      <p className="text-muted-foreground text-xs">
        Clinician view: {value === null ? "not marked" : `${value} mm`}
      </p>
    </Field>
  );
}

function ReadOnlyPreview() {
  return (
    <Field className="mx-auto w-full max-w-md">
      <FieldLabel id="vas-ro-label">Pain at discharge</FieldLabel>
      <Vas
        aria-labelledby="vas-ro-label"
        readOnly
        min={0}
        max={10}
        step={0.5}
        majorInterval={1}
        anchors={{ min: "No pain", max: "Worst pain imaginable" }}
        value={3.5}
      />
    </Field>
  );
}

export const vasDoc: ComponentDoc = {
  id: "vas",
  name: "VAS",
  description:
    "Visual analogue scale built on Slider: a ruler with major and minor ticks and end anchors, marked anywhere by finger, mouse or keyboard. It starts unmarked, with no thumb, so the respondent is not nudged towards a starting point, and an unmarked scale is never stored as 0.",
  installation: {
    cli: "npx shadcn@latest add vas",
    manual: "Copy and paste the vas and slider sources into your project.",
  },
  usage: `import { Vas } from "@/components/ui/vas"

const [value, setValue] = React.useState<number | null>(null)
<Vas min={0} max={10} step={0.5} majorInterval={1} minorInterval={0.5}
  anchors={{ min: "No pain", max: "Worst pain imaginable" }}
  value={value} onValueChange={setValue} />`,
  preview: {
    code: `<Vas
  min={0}
  max={10}
  step={0.5}
  majorInterval={1}
  minorInterval={0.5}
  anchors={{ min: "No pain", max: "Worst pain imaginable" }}
  formatValue={(v) => \`\${v} out of 10\`}
  value={value}
  onValueChange={setValue}
/>`,
    component: <PainPreview />,
  },
  examples: [
    {
      name: "Vertical thermometer",
      description:
        "A 0–100 vertical scale in the style of the EQ-5D health thermometer, best at the top.",
      code: `<Vas orientation="vertical" min={0} max={100} majorInterval={10} minorInterval={5}
  anchors={{ min: "The worst health you can imagine", max: "The best health you can imagine" }}
  value={value} onValueChange={setValue} />`,
      preview: <ThermometerPreview />,
    },
    {
      name: "Plain 100 mm line",
      description:
        "The classic VAS: no ticks and no number shown to the patient (majorInterval={0}, showValue={false}). The value, 0–100, stays with the form.",
      code: `<Vas majorInterval={0} showValue={false}
  anchors={{ min: "No itch", max: "Worst itch imaginable" }}
  value={value} onValueChange={setValue} />`,
      preview: <LinePreview />,
    },
    {
      name: "Read only",
      description: "A recorded value, shown on the same scale.",
      code: `<Vas readOnly min={0} max={10} step={0.5} majorInterval={1} value={3.5} />`,
      preview: <ReadOnlyPreview />,
    },
  ],
  props: [
    {
      name: "value",
      type: "number | null",
      default: "null",
      description: "The mark, or null while unmarked.",
    },
    {
      name: "onValueChange",
      type: "(value: number | null) => void",
      description: "Called as the mark moves.",
    },
    {
      name: "min / max",
      type: "number",
      default: "0 / 100",
      description: "Ends of the scale.",
    },
    {
      name: "step",
      type: "number",
      default: "1",
      description: "Snap step; 0.5 or 0.1 for decimal scales.",
    },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      default: '"horizontal"',
      description: "Vertical puts max at the top.",
    },
    {
      name: "majorInterval",
      type: "number",
      default: "(max − min) / 10",
      description: "Labelled ticks; 0 hides all ticks.",
    },
    {
      name: "minorInterval",
      type: "number",
      description: "Unlabelled ticks between the major ones.",
    },
    {
      name: "anchors",
      type: "{ min?, mid?, max? }",
      description: "Words at the ends (and middle) of the scale.",
    },
    {
      name: "showValue",
      type: "boolean",
      default: "true",
      description: "Show the marked value; it is still spoken when hidden.",
    },
    {
      name: "formatValue",
      type: "(value: number) => string",
      description: 'Shown and spoken value, e.g. "6.5 out of 10".',
    },
    {
      name: "unmarkedLabel",
      type: "string",
      default: '"Not marked"',
      description: "Text while nothing is marked.",
    },
    {
      name: "clearLabel",
      type: "string",
      default: '"Clear"',
      description:
        "Text of the control that removes the mark, shown once marked.",
    },
    {
      name: "readOnly / disabled",
      type: "boolean",
      default: "false",
      description: "Show a value that cannot be changed / grey it out.",
    },
    {
      name: "aria-label / aria-labelledby",
      type: "string",
      description: "Name of the scale; use aria-labelledby with a FieldLabel.",
    },
  ],
};
