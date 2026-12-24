import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { pageSummary } from "../page-output.js";
import { UpdatePageInputSchema, type UpdatePageInput } from "../schemas/update_page.js";

export function registerUpdatePageTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_update_page",
    {
      title: "Edit a landing page",
      description: `Edit an existing landing page: its name, slug, content (\`puck_data\`) and/or
\`settings\`. Provide at least one of those; fields you omit are left as-is.
Works on draft and published pages. It cannot archive or delete a page.

\`puck_data\` replaces the whole tree, so fetch the current one with
\`brixus_get_page\`, change it, and send the complete tree back. To change one
block, use \`brixus_update_page_blocks\` instead. \`settings\` are merged into the
existing settings.

A broken tree is refused with a 422 naming the block at fault, and nothing
changes. Otherwise the reply lists \`warnings\`: fields a block ignores, links
that will not work and blocks that are not shown. Fix those before you publish.

Editing never makes anything public. A published page keeps serving its
published content until \`brixus_publish_page\` is called again, so changed
content goes live only after you publish.

\`slug\` is the last part of the page's public address. It can only be changed
while the page is a draft (lowercase letters, numbers and hyphens). A slug that
another page already uses is refused with a 422; try a different one. Sending
\`name\` on a draft also regenerates an automatic slug, so leave \`name\` out
unless you are renaming.

The reply has the page's status and details, not its content.

Requires \`pages:write\` API key scope.
Use \`brixus_list_pages\` to discover page IDs.`,
      inputSchema: UpdatePageInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: UpdatePageInput) => {
      if (
        params.name === undefined &&
        params.slug === undefined &&
        params.puck_data === undefined &&
        params.settings === undefined
      ) {
        return {
          content: [
            {
              type: "text" as const,
              text: "Error: provide at least one of name, slug, puck_data or settings to change.",
            },
          ],
          isError: true,
        };
      }
      try {
        const page = await client.updatePage(params.page_id, {
          ...(params.name !== undefined && { name: params.name }),
          ...(params.slug !== undefined && { slug: params.slug }),
          ...(params.puck_data !== undefined && { puck_data: params.puck_data }),
          ...(params.settings !== undefined && { settings: params.settings }),
        });
        const result = pageSummary(page);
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
