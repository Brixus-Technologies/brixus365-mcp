import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import {
  GetPageAnalyticsInputSchema,
  type GetPageAnalyticsInput,
} from "../schemas/get_page_analytics.js";

export function registerGetPageAnalyticsTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_get_page_analytics",
    {
      title: "Get page analytics",
      description: `Get view and form-conversion analytics for a landing page.

Returns \`views\`, \`formSubmissions\` and \`conversionRate\` (submissions
divided by views: 0.25 means 25%). \`views\` counts the same visitor at most
once a minute. \`formSubmissions\` counts the submissions made on this page; the
form's own total is in \`brixus_get_form_analytics\`. Submissions from before
2 January 2027 have no page, and a page counts new ones only once it has been
published after that date. \`conversionRate\` is null when there are more
submissions than views: say there is no rate, don't work one out.

Requires \`pages:read\` or \`pages:write\` API key scope (Free tier and above).
Use \`brixus_list_pages\` to discover page IDs.`,
      inputSchema: GetPageAnalyticsInputSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (params: GetPageAnalyticsInput) => {
      try {
        const result = await client.getPageAnalytics(params.page_id);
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
