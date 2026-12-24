import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { pageSummary } from "../page-output.js";
import { PublishPageInputSchema, type PublishPageInput } from "../schemas/publish_page.js";

export function registerPublishPageTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_publish_page",
    {
      title: "Publish a landing page",
      description: `Publish a landing page: this makes it PUBLIC on the web at its \`publicUrl\`,
or puts the latest edits of an already-published page live. Anyone with the
link can see it, so check with the user before calling this.

Publishing is asynchronous. The call returns while the page is still being
built, with \`status\` \`publishing\`. Call \`brixus_get_page\` with
\`include_content: false\` a few seconds later: \`published\` means it is live, \`publish_failed\` means it did not go
out (calling this again retries).

A page is refused with a 422 \`page_not_publishable\` if it has no content, has
a form section with no form attached, or is archived. Fix the page with
\`brixus_update_page\` and publish again; retrying without a change fails the
same way. A 403 \`page_quota_exceeded\` means the account has reached its limit
of published pages.

Requires \`pages:publish\` API key scope (paid plans only: Standard and
Enterprise). \`pages:write\` alone cannot publish.
Use \`brixus_list_pages\` to discover page IDs.`,
      inputSchema: PublishPageInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (params: PublishPageInput) => {
      try {
        const result = pageSummary(await client.publishPage(params.page_id));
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
