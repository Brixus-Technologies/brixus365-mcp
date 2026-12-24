import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import {
  GetPageBlockSchemaInputSchema,
  type GetPageBlockSchemaInput,
} from "../schemas/get_page_block_schema.js";

export function registerGetPageBlockSchemaTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_get_page_block_schema",
    {
      title: "Get the landing page blocks",
      description: `List the blocks a landing page is built from and the exact fields each one takes.
Call this before you write or change \`puck_data\`: a field a block does not
have is ignored, so a guessed name means a dead link or missing text.

Each block has:
- \`fields\`: keyed by the path inside \`props\`, so \`content.href\` goes in
  \`{"content": {"href": "..."}}\`. \`example\` is what the editor starts with.
  Where \`shownIfLeftOut\` is true, a page that leaves the field out goes live
  with that sample text: set it, or send \`""\` to hide it.
- \`zones\`: the slots that hold other blocks, under the tree's
  \`zones["<block id>:<zone>"]\`.
- \`notes\`: what to know before using it, such as what goes wrong on phones.

Requires \`pages:read\` or \`pages:write\` API key scope (Free tier and above).`,
      inputSchema: GetPageBlockSchemaInputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (params: GetPageBlockSchemaInput) => {
      try {
        const blocks = (await client.getPageBlocks()).blocks as Record<string, unknown>;
        const wanted = params.block_types ?? Object.keys(blocks);
        const unknown = wanted.filter((type) => !(type in blocks));
        if (unknown.length > 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: `Error: no block named ${unknown.join(", ")}. Blocks: ${Object.keys(blocks).join(", ")}.`,
              },
            ],
            isError: true,
          };
        }
        const result = { blocks: Object.fromEntries(wanted.map((type) => [type, blocks[type]])) };
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result) }],
          structuredContent: result,
        };
      } catch (error) {
        return {
          content: [{ type: "text" as const, text: mapToolErrorMessage(error) }],
          isError: true,
        };
      }
    },
  );
}
