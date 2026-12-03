/** The shape of web/src/docs/docs.generated.ts (written by scripts/export_docs_data.py). */

export type Layer = "staging" | "intermediate" | "mart";

export interface DocColumn {
  name: string;
  type: string | null;
  nullable: boolean | null;
  description: string;
  allowedValues?: string[] | null;
  pattern?: string | null;
  /** primary / foreign (staging keys from the contract; marts from dbt entities). */
  key: string | null;
  entity?: string | null;
  role?: string | null;
  granularity?: string | null;
}

export interface DocNode {
  id: string;
  layer: Layer;
  group: string;
  description: string;
  grain: string | null;
  primaryKey: string[];
  optional: boolean;
  columns: DocColumn[];
  /** Models this one reads (dbt's dependency graph). Empty for staging. */
  upstream: string[];
  metrics: string[];
  semanticDimensions?: { name: string; type: string }[];
}

export interface DocJoin {
  from: string;
  fromColumn: string;
  to: string;
  toColumn: string;
  source: "contract" | "dbt test" | "semantic entity";
}

export interface DocMetric {
  name: string;
  label: string;
  definition: string;
  grain: string;
  unit: string;
  mart: string;
  column: string;
  owner: string;
  /** The dashboard page where it is shown. */
  page: string;
  /** From the dbt semantic layer: how the figure is calculated, and what it is built from. */
  formula: {
    expression: string;
    parts: { name: string; expression: string; source: string | null }[];
  } | null;
  /** Why it is not in the dbt semantic layer; null when it is. */
  semanticGap: string | null;
  edgeCases: string[];
}

export interface DocsData {
  contractVersion: string;
  conventions: string[];
  nodes: DocNode[];
  joins: DocJoin[];
  metrics: DocMetric[];
  /** The dashboard pages that show metrics, in navigation order. */
  metricPages: string[];
}
