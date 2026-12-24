import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { pageSummary } from "../page-output.js";
import { GetPageInputSchema, type GetPageInput } from "../schemas/get_page.js";

export function registerGetPageTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_get_page",
    {
      title: "Get page details",
      description: `Retrieve full details for a specific landing page by ID.

Returns the page's status, slug, public URL, Puck content tree
(\`puckData\`: the latest saved version, which may not be live yet), settings
(SEO, branding, embedded forms), view count, and whether that version has
changes that are not published (\`hasUnpublishedChanges\`).

The content tree can be long. Send \`include_content: false\` when you only
need the status or details.

\`status\` is \`draft\`, \`publishing\`, \`published\`, \`publish_failed\` or
\`archived\`. After \`brixus_publish_page\`, call this with
\`include_content: false\` until it reads \`published\` or \`publish_failed\`.

Every block's fields are described by \`brixus_get_page_block_schema\`.

Requires \`pages:read\` or \`pages:write\` API key scope (Free tier and above).
Use \`brixus_list_pages\` to discover page IDs.`,
      inputSchema: GetPageInputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (params: GetPageInput) => {
      try {
        const page = await client.getPage(params.page_id);
        const result =
          params.include_content === false
            ? pageSummary(page)
            : { ...pageSummary(page), puckData: page.puckData };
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
