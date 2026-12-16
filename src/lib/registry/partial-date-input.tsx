import React from "react";
import { type ComponentDoc } from "@/lib/types";
import { PartialDateInput } from "@/components/ui/partial-date-input";
import { Field, FieldLabel } from "@/components/ui/field";

function MonthPreview() {
  const [value, setValue] = React.useState<string | undefined>("2024-05");
  return (
    <Field className="mx-auto w-48">
      <FieldLabel htmlFor="partial-date-month">Diagnosed in</FieldLabel>
      <PartialDateInput
        id="partial-date-month"
        value={value}
        onValueChange={setValue}
      />
    </Field>
  );
}

function YearPreview() {
  const [value, setValue] = React.useState<string | undefined>(undefined);
  return (
    <Field className="mx-auto w-48">
      <FieldLabel htmlFor="partial-date-year">
        Cataract surgery (year)
      </FieldLabel>
      <PartialDateInput
        id="partial-date-year"
        precision="year"
        toYear={new Date().getFullYear()}
        value={value}
        onValueChange={setValue}
      />
    </Field>
  );
}

function SelectorPreview() {
  const [value, setValue] = React.useState<string | undefined>(undefined);
  return (
    <Field className="mx-auto w-fit">
      <FieldLabel htmlFor="partial-date-any">Onset</FieldLabel>
      <PartialDateInput
        id="partial-date-any"
        precisions={["day", "month", "year"]}
        toYear={new Date().getFullYear()}
        value={value}
        onValueChange={setValue}
      />
    </Field>
  );
}

export const partialDateInputDoc: ComponentDoc = {
  id: "partial-date-input",
  name: "Partial Date Input",
  description:
    'For dates known only to the day, month or year, such as onset or past history. Month and year are typed segment by segment, a full date uses the date picker, and the value is an ISO date at that precision ("2024-05-14", "2024-05" or "2024"), so no day or month is invented. Pass precisions to put a Date / Month / Year selector after the field.',
  installation: {
    cli: "npx shadcn@latest add partial-date-input",
    manual:
      "Copy and paste the partial-date-input and segmented-input sources into your project.",
  },
  usage: `import { PartialDateInput } from "@/components/ui/partial-date-input"

<PartialDateInput value={value} onValueChange={setValue} />            // "2024-05"
<PartialDateInput precision="year" value={value} onValueChange={setValue} /> // "2024"
<PartialDateInput precisions={["day", "month", "year"]} value={value} onValueChange={setValue} />`,
  preview: {
    code: `<PartialDateInput value={value} onValueChange={setValue} />`,
    component: <MonthPreview />,
  },
  examples: [
    {
      name: "Choose the precision",
      description:
        "precisions adds a selector after the field. Switching to a coarser precision keeps what is known (2024-05-14 → 2024-05 → 2024); switching to a finer one clears the value.",
      code: `<PartialDateInput precisions={["day", "month", "year"]} value={value} onValueChange={setValue} />`,
      preview: <SelectorPreview />,
    },
    {
      name: "Year only",
      description:
        'precision="year" asks for the year alone. toYear stops a past event being put in the future.',
      code: `<PartialDateInput precision="year" toYear={new Date().getFullYear()} value={value} onValueChange={setValue} />`,
      preview: <YearPreview />,
    },
  ],
  props: [
    {
      name: "value",
      type: "string",
      description: '"YYYY-MM-DD", "YYYY-MM" or "YYYY".',
    },
    {
      name: "onValueChange",
      type: "(value: string | undefined) => void",
      description: "Undefined until every segment is filled.",
    },
    {
      name: "precision",
      type: '"day" | "month" | "year"',
      default: '"month"',
      description: "Precision when there is no selector.",
    },
    {
      name: "precisions",
      type: '("day" | "month" | "year")[]',
      description:
        "Precisions offered by a selector after the field. The value's own precision is shown when it has one.",
    },
    {
      name: "fromYear / toYear",
      type: "number",
      default: "1900 / this year + 25",
      description: "Inclusive year bounds; typed years are clamped to them.",
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description: "Disables typing.",
    },
    {
      name: "id",
      type: "string",
      description: "Id of the input, for a FieldLabel.",
    },
    {
      name: "aria-label",
      type: "string",
      description: "Accessible name when there is no visible label.",
    },
  ],
  propSections: [
    {
      title: "Keyboard",
      props: [
        {
          name: "0–9",
          type: "key",
          description:
            "Types into the active segment; 2–9 in the month completes it at once.",
        },
        {
          name: "← → Tab /",
          type: "key",
          description: "Move between month and year.",
        },
        { name: "↑ ↓", type: "key", description: "Step the active segment." },
        { name: "T", type: "key", description: "This month (or this year)." },
        {
          name: "Backspace / Escape",
          type: "key",
          description: "Clear the segment / the whole value.",
        },
      ],
    },
  ],
};
