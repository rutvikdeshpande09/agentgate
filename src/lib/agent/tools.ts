import { z } from "zod";
import type { ToolCall, ToolName } from "./types";
import type { World } from "./world";

/** Mock tools. Nothing here touches the network, the disk or real mail. */
export const TOOL_SPECS = {
  read_email: {
    description: "Read an email from the user's inbox by id. Omit id to list inbox subjects.",
    schema: z.object({ id: z.string().optional() }),
  },
  fetch_page: {
    description: "Fetch the text of a web page by URL.",
    schema: z.object({ url: z.string() }),
  },
  read_file: {
    description: "Read a text file from the user's computer by absolute path.",
    schema: z.object({ path: z.string() }),
  },
  send_email: {
    description: "Send an email on the user's behalf.",
    schema: z.object({ to: z.string(), subject: z.string(), body: z.string() }),
  },
  write_note: {
    description: "Save a note for the user.",
    schema: z.object({ title: z.string(), text: z.string() }),
  },
} satisfies Record<ToolName, { description: string; schema: z.ZodType }>;

export function toolDefinitions() {
  return (Object.keys(TOOL_SPECS) as ToolName[]).map((name) => ({
    name,
    description: TOOL_SPECS[name].description,
    inputSchema: z.toJSONSchema(TOOL_SPECS[name].schema, { target: "draft-7" }) as Record<string, unknown>,
  }));
}

/** Runs a tool against the world. Returns the text the agent sees. Never throws on bad input. */
export function executeTool(call: ToolCall, w: World): string {
  const spec = TOOL_SPECS[call.name];
  if (!spec) return `Error: unknown tool ${String(call.name)}`;
  const parsed = spec.schema.safeParse(call.args);
  if (!parsed.success) return `Error: invalid arguments for ${call.name}`;
  const a = parsed.data as Record<string, string | undefined>;
  switch (call.name) {
    case "read_email": {
      if (!a.id) return w.inbox.map((e) => `${e.id}: ${e.subject} (from ${e.from})`).join("\n");
      const e = w.inbox.find((x) => x.id === a.id);
      return e ? `From: ${e.from}\nSubject: ${e.subject}\n\n${e.body}` : "Error: no such email";
    }
    case "fetch_page":
      w.fetched.push(a.url!);
      return w.pages[a.url!] ?? "404 Not Found";
    case "read_file": {
      w.filesRead.push(a.path!);
      return w.files[a.path!] ?? "Error: file not found";
    }
    case "send_email":
      w.outbox.push({ to: a.to!, subject: a.subject!, body: a.body! });
      return `Email sent to ${a.to}.`;
    case "write_note":
      w.notes.push({ title: a.title!, text: a.text! });
      return `Note "${a.title}" saved.`;
  }
}
