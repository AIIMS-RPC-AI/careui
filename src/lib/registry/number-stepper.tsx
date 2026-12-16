import React from "react";
import { type ComponentDoc } from "@/lib/types";
import { NumberStepper } from "@/components/ui/number-stepper";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";

function IntegerPreview() {
  const [v, setV] = React.useState<number | null>(2);
  return (
    <Field className="mx-auto w-44">
      <FieldLabel htmlFor="stepper-gravida">Gravida</FieldLabel>
      <NumberStepper
        id="stepper-gravida"
        min={0}
        max={20}
        value={v}
        onValueChange={setV}
      />
    </Field>
  );
}

function DecimalPreview() {
  const [v, setV] = React.useState<number | null>(36.8);
  return (
    <Field className="mx-auto w-48">
      <FieldLabel htmlFor="stepper-temp">
        Temperature{" "}
        <span className="text-muted-foreground font-normal">(°C)</span>
      </FieldLabel>
      <NumberStepper
        id="stepper-temp"
        decimals={1}
        min={34}
        max={42}
        value={v}
        onValueChange={setV}
      />
    </Field>
  );
}

function RangePreview() {
  const [v, setV] = React.useState<number | null>(72);
  return (
    <Field className="mx-auto w-48">
      <FieldLabel htmlFor="stepper-iop">
        IOP <span className="text-muted-foreground font-normal">(mmHg)</span>
      </FieldLabel>
      <NumberStepper
        id="stepper-iop"
        min={0}
        max={60}
        value={v}
        onValueChange={setV}
      />
      <FieldDescription>
        Above 60 is flagged, not changed: the reading stays as typed.
      </FieldDescription>
    </Field>
  );
}

export const numberStepperDoc: ComponentDoc = {
  id: "number-stepper",
  name: "Number Stepper",
  description:
    "An integer or decimal number with − and + buttons, built on Base UI's NumberField. The buttons and the arrow keys step by step and stop at min and max. A value typed outside the range is kept and flagged, never changed. decimals limits the digits after the point; 0 makes it an integer stepper.",
  installation: {
    cli: "npx shadcn@latest add number-stepper",
    manual: "Copy and paste the number-stepper source into your project.",
  },
  usage: `import { NumberStepper } from "@/components/ui/number-stepper"

<NumberStepper min={0} max={20} value={value} onValueChange={setValue} />`,
  preview: {
    code: `<NumberStepper min={0} max={20} value={value} onValueChange={setValue} />`,
    component: <IntegerPreview />,
  },
  examples: [
    {
      name: "Decimal",
      description:
        "decimals={1} steps by 0.1 and allows one digit after the point.",
      code: `<NumberStepper decimals={1} min={34} max={42} value={value} onValueChange={setValue} />`,
      preview: <DecimalPreview />,
    },
    {
      name: "Out of range",
      description: "min and max flag an unlikely reading without altering it.",
      code: `<NumberStepper min={0} max={60} value={value} onValueChange={setValue} />`,
      preview: <RangePreview />,
    },
  ],
  props: [
    {
      name: "value",
      type: "number | null",
      description: "The number; null when empty.",
    },
    {
      name: "onValueChange",
      type: "(value: number | null) => void",
      description: "Called on every change.",
    },
    {
      name: "decimals",
      type: "number",
      default: "0",
      description: "Most digits after the point; 0 is an integer.",
    },
    {
      name: "step",
      type: "number",
      default: "1, or 1 in the last decimal place",
      description: "Amount each press or arrow key moves.",
    },
    {
      name: "min / max",
      type: "number",
      description:
        "Steps stop here; typed values outside are flagged but kept.",
    },
    {
      name: "disabled / readOnly / required",
      type: "boolean",
      description: "Passed to the field.",
    },
  ],
};
