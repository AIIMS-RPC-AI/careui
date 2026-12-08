import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { TOOL_LABEL } from "./labels";
import { layerVisible } from "./layers";
import type { Layer } from "./model";

interface Props {
  layers: readonly Layer[];
  selectedId: string | null;
  readOnly: boolean;
  /** Which view these marks are on, e.g. "2. Retina posterior pole — left eye (OS)". */
  view: string;
  onSelect: (id: string | null) => void;
  onDeselect: () => void;
  onRename: (id: string, label: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: "up" | "down") => void;
  onShowAll: (visible: boolean) => void;
}

/** Label text field that commits on blur or Enter so one edit is one undo step. */
function LabelField({
  value,
  ariaLabel,
  onCommit,
}: {
  value: string;
  ariaLabel: string;
  onCommit: (label: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft.trim() !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <Input
      className="h-8 min-w-0 flex-1"
      aria-label={ariaLabel}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(null);
      }}
    />
  );
}

/**
 * The numbered mark list: select to highlight, rename, hide, reorder, delete. Read-only it is
 * a plain legend (number, swatch, tool, label); selecting still works.
 */
export function LayerList(p: Props) {
  if (!p.layers.length) return null;
  return (
    <section aria-label="Marks" className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold">Marks</h4>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!p.selectedId}
            onClick={p.onDeselect}
          >
            Deselect
          </Button>
        </div>
        {!p.readOnly && (
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => p.onShowAll(true)}
            >
              Show all
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => p.onShowAll(false)}
            >
              Hide all
            </Button>
          </div>
        )}
      </div>
      <p className="text-muted-foreground text-xs">{p.view}</p>
      <ol className="space-y-1">
        {p.layers.map((layer, index) => {
          const number = index + 1;
          const name = layer.label || TOOL_LABEL[layer.tool];
          const selected = p.selectedId === layer.id;
          const visible = layerVisible(layer);
          return (
            <li
              key={layer.id}
              className={`space-y-1 rounded-md border px-2 py-1 ${selected ? "border-primary bg-primary/10" : "border-border"} ${visible ? "" : "opacity-60"}`}
            >
              {/* Row 1: number, tool and the view/order buttons. Row 2: the note and delete. */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm"
                  aria-pressed={selected}
                  aria-label={`Mark ${number}: ${name}`}
                  onClick={() => p.onSelect(selected ? null : layer.id)}
                >
                  <span
                    className="inline-flex size-5 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: layer.color }}
                  >
                    {number}
                  </span>
                  <span className="text-muted-foreground truncate text-xs">
                    {TOOL_LABEL[layer.tool]}
                  </span>
                </button>
                {p.readOnly ? (
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {layer.label}
                    {!visible && " (hidden)"}
                  </span>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      aria-label={
                        visible ? `Hide mark ${number}` : `Show mark ${number}`
                      }
                      aria-pressed={!visible}
                      onClick={() => p.onToggle(layer.id)}
                    >
                      {visible ? <Eye /> : <EyeOff />}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={index === 0}
                      aria-label={`Move mark ${number} up`}
                      onClick={() => p.onMove(layer.id, "up")}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      disabled={index === p.layers.length - 1}
                      aria-label={`Move mark ${number} down`}
                      onClick={() => p.onMove(layer.id, "down")}
                    >
                      <ArrowDown />
                    </Button>
                  </>
                )}
              </div>
              {!p.readOnly && (
                <div className="flex items-center gap-2">
                  <LabelField
                    value={layer.label}
                    ariaLabel={`Note for mark ${number}`}
                    onCommit={(label) => p.onRename(layer.id, label)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    aria-label={`Delete mark ${number}`}
                    onClick={() => p.onRemove(layer.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
