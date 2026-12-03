import type { ReactNode } from "react";
import { docsData } from "./docs.generated";
import { JOIN_SOURCE_LABEL, LAYERS } from "./graph";
import type { DocColumn, DocNode } from "./types";

/** Text from the YAML sources, with `inline code` shown as code. */
export function Prose({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) =>
        i % 2 ? (
          <code key={i} className="font-mono text-foreground">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}

export const byId = new Map(docsData.nodes.map((n) => [n.id, n]));

export function layerLabel(n: DocNode): string {
  return LAYERS.find((l) => l.id === n.layer)!.label;
}

/** Small label: PK, FK, a time grain, an enum value. */
function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border px-1 text-[0.6875rem] leading-4 text-ink-secondary">
      {children}
    </span>
  );
}

function keyTag(c: DocColumn, node: DocNode): string | null {
  if (c.key === "primary") return "PK";
  if (c.key === "foreign") return "FK";
  if (node.layer === "mart" && c.role === "time")
    return c.granularity ?? "time";
  return null;
}

/** Columns of one table: the same list in the dictionary and in the model's side panel. */
export function ColumnTable({ node }: { node: DocNode }) {
  return (
    <table className="w-full text-left text-xs">
      <caption className="sr-only">Columns of {node.id}</caption>
      <thead className="text-muted-foreground">
        <tr>
          <th scope="col" className="py-1 pr-3 font-normal">
            Column
          </th>
          <th scope="col" className="py-1 pr-3 font-normal">
            Type
          </th>
          <th scope="col" className="py-1 font-normal">
            Meaning
          </th>
        </tr>
      </thead>
      <tbody>
        {node.columns.map((c) => {
          const tag = keyTag(c, node);
          return (
            <tr key={c.name} className="border-t align-top">
              <td className="py-1.5 pr-3">
                <span className="font-mono text-foreground">{c.name}</span>
                {tag && (
                  <span className="ml-1.5">
                    <Tag>{tag}</Tag>
                  </span>
                )}
              </td>
              <td className="py-1.5 pr-3 text-muted-foreground">
                {c.type}
                {c.nullable === false && (
                  <span title="Never null"> · req.</span>
                )}
              </td>
              <td className="py-1.5 text-ink-secondary">
                {c.description ? (
                  <Prose text={c.description} />
                ) : (
                  <span className="text-muted-foreground">
                    Not described yet
                  </span>
                )}
                {c.allowedValues && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {c.allowedValues.map((v) => (
                      <Tag key={v}>{v}</Tag>
                    ))}
                  </span>
                )}
                {c.pattern && (
                  <span className="mt-1 block font-mono">{c.pattern}</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Chips({
  ids,
  onSelect,
}: {
  ids: string[];
  onSelect: (id: string) => void;
}) {
  if (!ids.length) return <p className="text-xs text-muted-foreground">None</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onSelect(id)}
            className="rounded-md bg-foreground/5 px-1.5 py-0.5 font-mono text-xs hover:bg-foreground/10"
          >
            {id}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h4 className="mb-1.5 mt-5 text-xs font-medium text-muted-foreground">
      {children}
    </h4>
  );
}

/** Everything about one table, with links to the tables around it. */
export function TablePanel({
  node,
  onSelect,
  onOpenMetric,
}: {
  node: DocNode;
  onSelect: (id: string) => void;
  onOpenMetric: (name: string) => void;
}) {
  const joins = docsData.joins.filter(
    (j) => j.from === node.id || j.to === node.id,
  );
  const feeds = docsData.nodes
    .filter((n) => n.upstream.includes(node.id))
    .map((n) => n.id);
  const metrics = docsData.metrics.filter((m) => m.mart === node.id);
  return (
    <div>
      <p className="text-xs text-muted-foreground">
        {layerLabel(node)} · {node.group}
        {node.optional && " · optional source"}
      </p>
      <h3 className="mt-0.5 break-all font-display text-xl tracking-tight">
        {node.id}
      </h3>
      <p className="mt-1 text-sm text-ink-secondary">
        {node.description ? (
          <Prose text={node.description} />
        ) : (
          "No description yet."
        )}
      </p>
      {node.grain && (
        <p className="mt-2 text-xs">
          <span className="text-muted-foreground">Grain </span>
          {node.grain}
        </p>
      )}
      {node.primaryKey.length > 0 && (
        <p className="mt-1 text-xs">
          <span className="text-muted-foreground">Primary key </span>
          <span className="font-mono">{node.primaryKey.join(", ")}</span>
        </p>
      )}

      <Heading>Joins ({joins.length})</Heading>
      {joins.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No declared or inferred joins.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {joins.map((j) => {
            const out = j.from === node.id;
            const other = out ? j.to : j.from;
            return (
              <li key={`${j.from}>${j.to}`} className="text-xs">
                <button
                  type="button"
                  onClick={() => onSelect(other)}
                  className="font-mono hover:underline"
                >
                  {other}
                </button>
                <span className="text-muted-foreground">
                  {" "}
                  on {out ? j.fromColumn : j.toColumn} ={" "}
                  {out ? j.toColumn : j.fromColumn}
                </span>
                <span className="block text-muted-foreground">
                  {JOIN_SOURCE_LABEL[j.source]}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <Heading>Reads from</Heading>
      <Chips ids={node.upstream} onSelect={onSelect} />
      <Heading>Feeds</Heading>
      <Chips ids={feeds} onSelect={onSelect} />

      {metrics.length > 0 && (
        <>
          <Heading>Metrics computed here ({metrics.length})</Heading>
          <ul className="space-y-1">
            {metrics.map((m) => (
              <li key={m.name}>
                <button
                  type="button"
                  onClick={() => onOpenMetric(m.name)}
                  className="text-left text-xs hover:underline"
                >
                  {m.label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {node.semanticDimensions && node.semanticDimensions.length > 0 && (
        <>
          <Heading>Semantic model: slice by</Heading>
          <p className="flex flex-wrap gap-1">
            {node.semanticDimensions.map((d) => (
              <Tag key={d.name}>
                {d.name} · {d.type}
              </Tag>
            ))}
          </p>
        </>
      )}

      <Heading>Columns ({node.columns.length})</Heading>
      <ColumnTable node={node} />
    </div>
  );
}
