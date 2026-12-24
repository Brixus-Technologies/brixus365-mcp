import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { pageSummary } from "../page-output.js";
import {
  UpdatePageBlockInputSchema,
  type UpdatePageBlockInput,
} from "../schemas/update_page_block.js";

type Json = Record<string, unknown>;
type Block = { type: string; props: Json };

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function merge(base: Json, patch: Json): Json {
  const out = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const current = out[key];
    out[key] = isObject(current) && isObject(value) ? merge(current, value) : value;
  }
  return out;
}

export function registerUpdatePageBlockTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_update_page_block",
    {
      title: "Edit one block of a landing page",
      description: `Change one block of a landing page, such as a headline, a button's link or a
picture, without sending the whole page again. To add, remove or move blocks,
use \`brixus_update_page\`.

The reply lists \`warnings\` for the whole page: fields a block ignores and
links that will not work. Fix those before you publish.

Like any edit, this changes the saved page only. Visitors see it after
\`brixus_publish_page\`.

Requires \`pages:write\` API key scope.`,
      inputSchema: UpdatePageBlockInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: UpdatePageBlockInput) => {
      try {
        const { puckData } = await client.getPage(params.page_id);
        const tree = (puckData ?? {}) as { content?: Block[]; zones?: Record<string, Block[]> };
        const blocks = [tree.content ?? [], ...Object.values(tree.zones ?? {})].flat();
        const block = blocks.find((b) => b?.props?.id === params.block_id);
        if (!block) {
          const ids = blocks.map((b) => `${b.props?.id} (${b.type})`).join(", ");
          return {
            content: [
              {
                type: "text" as const,
                text: `Error: this page has no block with the id '${params.block_id}'. Its blocks: ${ids || "none"}.`,
              },
            ],
            isError: true,
          };
        }
        block.props = { ...merge(block.props, params.props), id: params.block_id };
        const result = pageSummary(await client.updatePage(params.page_id, { puck_data: tree }));
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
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
