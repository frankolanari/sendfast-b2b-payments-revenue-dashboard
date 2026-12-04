import { useRef } from "react";
import {
  SankeyChart,
  SankeyLink,
  SankeyNode,
  SankeyTooltip,
} from "@/components/ui/charts";
import { count, currency, percent } from "@/lib/format";
import { ScrollX } from "@/components/ScrollX";
import type { FlowLink, FlowNode } from "./flows";
import { TooltipBody } from "./TooltipBody";

/** Draws a Sankey from prepared nodes and links (colours included); see flows.ts. */
export function Sankey({
  nodes,
  links,
  ariaLabel,
  aspectRatio = "16 / 7",
  onSelect,
}: {
  nodes: FlowNode[];
  links: FlowLink[];
  ariaLabel: string;
  aspectRatio?: string;
  /** A click on a source, an outcome, or the band between them, by node name. */
  onSelect?: (pick: { source?: string; target?: string }) => void;
}) {
  const hovered = useRef<{ source?: string; target?: string } | null>(null);
  // Every deal once: the bands out of the sources (bands after won carry the same won deals on).
  const first = links.filter((l) => nodes[l.source]?.category === "source");
  const all = first.reduce((a, l) => a + l.value, 0);
  const of = (side: "source" | "target", i: number) =>
    links.filter((l) => l[side] === i);
  const sum = (ls: FlowLink[], k: "value" | "amount") =>
    ls.reduce((a, l) => a + l[k], 0);
  return (
    <div
      className={onSelect ? "cursor-pointer" : undefined}
      onClick={() => hovered.current && onSelect?.(hovered.current)}
      onMouseLeave={() => (hovered.current = null)}
    >
      <ScrollX minWidth={560}>
        <SankeyChart
          ariaLabel={ariaLabel}
          aspectRatio={aspectRatio}
          data={{
            // The chart knows sources and outcomes; the ends after won are outcomes to it.
            nodes: nodes.map(({ name, category }) => ({
              name,
              category: category === "after" ? "outcome" : category,
            })),
            links: links.map(({ source, target, value }) => ({
              source,
              target,
              value,
            })),
          }}
          // Room for the longest group name on the left (rep names, industries).
          margin={{
            left: Math.max(
              90,
              8 * Math.max(...nodes.map((n) => n.name.length), 0),
            ),
            // Room for the longest end name on the right ("Not yet transacting").
            right: Math.max(
              90,
              8 *
                Math.max(
                  ...nodes
                    .filter((n) => n.category !== "source")
                    .map((n) => n.name.length),
                  0,
                ),
            ),
          }}
        >
          <SankeyLink
            getLinkColor={(_, i) =>
              links[i]?.color ?? "var(--chart-neutral-bar)"
            }
          />
          <SankeyNode
            getNodeColor={(_, i) =>
              nodes[i]?.color ?? "var(--chart-neutral-bar)"
            }
            formatValue={(v) => count(v)}
          />
          <SankeyTooltip
            linkContent={({ link }) => {
              // Bands after won share their ends, so a band is found by its place in the data.
              const l =
                (link.index === undefined ? undefined : links[link.index]) ??
                links.find(
                  (x) => x.source === link.source && x.target === link.target,
                );
              if (!l) return null;
              const group = l.group ?? nodes[l.source].name;
              hovered.current = { source: group, target: nodes[l.target].name };
              const fromSource = sum(
                first.filter((x) => nodes[x.source].name === group),
                "value",
              );
              return (
                <TooltipBody
                  title={
                    l.group
                      ? `${l.group}: Won → ${nodes[l.target].name}`
                      : `${nodes[l.source].name} → ${nodes[l.target].name}`
                  }
                  total={`${count(l.value)} deals`}
                  rows={[
                    {
                      label: "Share of this group's deals",
                      value: percent(l.value / fromSource),
                    },
                    {
                      label: "Share of all deals",
                      value: percent(l.value / all),
                    },
                    { label: "Deal value", value: currency(l.amount) },
                  ]}
                />
              );
            }}
            nodeContent={({ index }) => {
              const isSource = nodes[index]?.category === "source";
              const mine = of(isSource ? "source" : "target", index);
              // Won also flows on: show where its deals went next.
              const next = isSource ? [] : of("source", index);
              hovered.current = isSource
                ? { source: nodes[index].name }
                : { target: nodes[index].name };
              const deals = sum(mine, "value");
              return (
                <TooltipBody
                  title={nodes[index].name}
                  total={`${count(deals)} deals`}
                  rows={[
                    {
                      label: "Share of all deals",
                      value: percent(deals / all),
                    },
                    {
                      label: "Deal value",
                      value: currency(sum(mine, "amount")),
                    },
                    // The breakdown on the other side: where a source went, or where an outcome came from.
                    ...mine.map((l) => {
                      const other = nodes[isSource ? l.target : l.source];
                      const name = l.group ?? other.name;
                      return {
                        color: l.group ? l.color : other.color,
                        label: name,
                        value: `${count(l.value)} (${percent(l.value / deals, 0)})`,
                      };
                    }),
                    ...[...new Set(next.map((l) => l.target))].map((t) => {
                      const went = sum(
                        next.filter((l) => l.target === t),
                        "value",
                      );
                      return {
                        color: nodes[t].color,
                        label: `Then ${nodes[t].name.toLowerCase()}`,
                        value: `${count(went)} (${percent(went / deals, 0)})`,
                      };
                    }),
                  ]}
                />
              );
            }}
          />
        </SankeyChart>
      </ScrollX>
    </div>
  );
}
