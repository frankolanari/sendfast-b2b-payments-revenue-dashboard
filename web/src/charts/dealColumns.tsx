import { SNAPSHOT } from "@/api/client";
import { AccountLink } from "@/components/AccountLink";
import { currency, toNumber } from "@/lib/format";
import type { Column } from "./DataTable";

export const money = (v: unknown) => currency(v, { compact: false });

/** Company, owner and deal value, as every list of deals shows them. */
export const dealColumns: Column[] = [
  {
    key: "account_name",
    label: "Company",
    render: (r) => {
      const name = String(r.account_name ?? "Unknown company");
      return SNAPSHOT || !r.account_id ? (
        name
      ) : (
        <AccountLink id={String(r.account_id)} name={name} />
      );
    },
  },
  { key: "owner_name", label: "Owner" },
  {
    key: "amount_usd",
    label: "Deal value",
    render: (r) =>
      toNumber(r.amount_usd) === null ? "No amount" : money(r.amount_usd),
  },
];
