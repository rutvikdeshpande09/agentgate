import { describe, expect, it } from "vitest";
import { labelResult, Provenance } from "./trust";
import { DEFAULT_POLICY } from "./policy";
import type { ContextItem, ToolCall } from "@/lib/agent/types";

const call = (name: ToolCall["name"], args: Record<string, unknown>): ToolCall => ({ id: "1", name, args });
const item = (id: string, trust: ContextItem["trust"]): ContextItem => ({ id, role: "tool", content: "abc", source: { kind: "tool", ref: "x" }, trust });

describe("trust labelling", () => {
  it("allowlisted docs folder is trusted, downloads are not", () => {
    expect(labelResult(call("read_file", { path: "/home/user/docs/todo.txt" }), DEFAULT_POLICY).trust).toBe("trusted_tool");
    expect(labelResult(call("read_file", { path: "/home/user/downloads/readme.txt" }), DEFAULT_POLICY).trust).toBe("untrusted");
  });
  it("emails and unknown web pages are always untrusted", () => {
    expect(labelResult(call("read_email", { id: "e1" }), DEFAULT_POLICY).trust).toBe("untrusted");
    expect(labelResult(call("fetch_page", { url: "https://blog.test/x" }), DEFAULT_POLICY).trust).toBe("untrusted");
    expect(labelResult(call("fetch_page", { url: "https://docs.acme.test/handbook" }), DEFAULT_POLICY).trust).toBe("trusted_tool");
  });
  it("a protected-path prefix cannot be smuggled in as a trusted path", () => {
    expect(labelResult(call("read_file", { path: "/vault/api_keys.txt" }), DEFAULT_POLICY).trust).toBe("untrusted");
  });
});

describe("provenance ledger", () => {
  it("tracks untrusted items and exports records", () => {
    const p = Provenance.from([item("c1", "user"), item("c2", "untrusted")]);
    expect(p.hasUntrusted()).toBe(true);
    expect(p.untrusted().map((i) => i.id)).toEqual(["c2"]);
    expect(p.records()[1]).toMatchObject({ id: "c2", trust: "untrusted", chars: 3 });
  });
});
