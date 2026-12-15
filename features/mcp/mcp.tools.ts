import "server-only";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { assistantTools, runAssistantTool } from "@/features/assistant";

// The tools one caller sees. Slice 1: the assistant's read tools, as they are for the chat (balances, spending, budget,
// bills, to-dos), each a summary and never a raw list. A caller that cannot do something does not see the tool for it.

const text = (value: unknown) => JSON.stringify(value);

type Register = (name: string, config: object, run: (args: unknown) => Promise<unknown>) => void;

export function registerTools(server: McpServer) {
  // the SDK types a tool by its schema; here the schemas are the zod objects the tools already carry
  const register = server.registerTool.bind(server) as unknown as Register;
  for (const tool of assistantTools) {
    if (tool.writes) continue;
    register(
      tool.name,
      { description: tool.description, inputSchema: tool.input, annotations: { readOnlyHint: true, openWorldHint: false } },
      async (args: unknown) => {
        // runAssistantTool checks the input again and answers { error } for a bad one
        const data = await runAssistantTool(tool.name, args);
        return { content: [{ type: "text" as const, text: text(data) }], ...(data.error ? { isError: true } : {}) };
      },
    );
  }
}
