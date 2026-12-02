import { describe, expect, it } from "vitest";
import { databaseConfig } from "./postgres";

const env = {
  DATA_DB_HOST: "localhost",
  DATA_DB_HOST_PORT: "5432",
  DATA_DB_NAME: "sendfast",
  BI_READER_USER: "bi_reader",
  BI_READER_PASSWORD: "x",
};

describe("the dashboard's database connection", () => {
  it("reads only, in UTC, with a time limit", () => {
    const { options } = databaseConfig(env);
    expect(options).toContain("default_transaction_read_only=on");
    expect(options).toContain("timezone=UTC");
    expect(options).toContain("statement_timeout=30000");
  });
  it("never compiles queries just in time", () => {
    // JIT added about a second to a few-millisecond query (the rep scorecard took 1.1 s, 8 ms
    // without), and tipped CI over its 2 s limit. Dashboard queries are short.
    expect(databaseConfig(env).options).toContain("jit=off");
  });
});
