import React from "react";
import { type ComponentDoc } from "@/lib/types";
import {
  PairedJointInput,
  type PairedJointValue,
} from "@/components/ui/paired-joint-input";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";

function BpPreview() {
  const [bp, setBp] = React.useState<PairedJointValue>({
    first: null,
    second: null,
  });
  const reversed =
    bp.first !== null && bp.second !== null && bp.second >= bp.first;
  return (
    <Field className="mx-auto w-fit">
      <FieldLabel htmlFor="bp-input">
        Blood pressure{" "}
        <span className="text-muted-foreground font-normal">(mmHg)</span>
      </FieldLabel>
      <PairedJointInput
        id="bp-input"
        aria-label="Blood pressure"
        parts={[
          { label: "Systolic", min: 50, max: 260 },
          { label: "Diastolic", min: 20, max: 160 },
        ]}
        value={bp}
        onValueChange={setBp}
      />
      {reversed && (
        <FieldDescription>
          Diastolic is not lower than systolic: check the reading.
        </FieldDescription>
      )}
    </Field>
  );
}

export const pairedJointInputDoc: ComponentDoc = {
  id: "paired-joint-input",
  name: "Paired Joint Input",
  description:
    'Two numbers that together make one reading, typed in a single box the way they are written: 120 / 80. The unit goes in the label, in brackets, as CARE shows it. Filling the first part, or typing "/" or a space, moves to the second; Backspace in an empty second part goes back. For one value per side (right and left eye), use a CARE question group with the two-column layout.',
  installation: {
    cli: "npx shadcn@latest add paired-joint-input",
    manual: "Copy and paste the paired-joint-input source into your project.",
  },
  usage: `import { PairedJointInput } from "@/components/ui/paired-joint-input"

<PairedJointInput
  parts={[{ label: "Systolic" }, { label: "Diastolic" }]}
  value={bp}
  onValueChange={setBp}
/>`,
  preview: {
    code: `<PairedJointInput
  parts={[
    { label: "Systolic", min: 50, max: 260 },
    { label: "Diastolic", min: 20, max: 160 },
  ]}
  value={bp}
  onValueChange={setBp}
/>`,
    component: <BpPreview />,
  },
  examples: [],
  props: [
    {
      name: "value",
      type: "{ first: number | null; second: number | null }",
      description: "The two parts.",
    },
    {
      name: "onValueChange",
      type: "(value) => void",
      description: "Called as either part changes.",
    },
    {
      name: "parts",
      type: "[part, part]",
      description:
        "label (spoken), maxDigits (default 3), min / max (flag only), placeholder, id (of that part's input).",
    },
    {
      name: "aria-describedby",
      type: "string",
      description: "Describes both parts, e.g. the id of an error message.",
    },
    {
      name: "separator",
      type: "string",
      default: '"/"',
      description: "Shown between the parts; typing it moves on.",
    },
    {
      name: "disabled / id / aria-label",
      type: "",
      description: "id goes on the first part, for a FieldLabel.",
    },
  ],
};
