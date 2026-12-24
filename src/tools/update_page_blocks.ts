import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { pageSummary } from "../page-output.js";
import {
  UpdatePageBlocksInputSchema,
  type UpdatePageBlocksInput,
} from "../schemas/update_page_blocks.js";

export function registerUpdatePageBlocksTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_update_page_blocks",
    {
      title: "Edit blocks of a landing page",
      description: `Change one or more blocks of a landing page, such as a headline, a button's
link or a picture, without sending the whole page again. To add, remove or
move blocks, use \`brixus_update_page\`.

The reply lists \`warnings\` for the whole page: fields a block ignores and
links that will not work. Fix those before you publish.

Like any edit, this changes the saved page only. Visitors see it after
\`brixus_publish_page\`.

Requires \`pages:write\` API key scope.`,
      inputSchema: UpdatePageBlocksInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: UpdatePageBlocksInput) => {
      try {
        const result = pageSummary(
          await client.updatePage(params.page_id, { block_props: params.blocks }),
        );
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
