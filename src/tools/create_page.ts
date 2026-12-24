import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { pageSummary } from "../page-output.js";
import { CreatePageInputSchema, type CreatePageInput } from "../schemas/create_page.js";

export function registerCreatePageTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_create_page",
    {
      title: "Create a landing page",
      description: `Create a new landing page, either from a template or from your own content.

Send exactly one of:
- \`template_id\`: clone a page template. Use \`brixus_list_page_templates\`
  to find one.
- \`puck_data\`: build the page yourself from a Puck content tree. The shape is
  described on the \`puck_data\` field. The tree is checked before anything is
  saved: a bad one is refused with a 422 that names the block at fault, so fix
  it and send again.

\`settings\` (the page's search and sharing details) can go with either.

The safest way to write a tree is to start from a template: create a page
from one, read it with \`brixus_get_page\`, and copy the exact block shapes
from its \`puckData\`. Then change the text, images and order, and send the
result with \`brixus_update_page\`.

To put a form on the page, add a \`PageFormEmbed\` block whose
\`props.content.formId\` is the id of a published form (see
\`brixus_list_forms\`). A page with an empty form section cannot be published.

The page is created as a DRAFT and is not public. It goes live only when you
call \`brixus_publish_page\`. The reply has the page's id, status and address,
not its content; read that with \`brixus_get_page\`.

Requires \`pages:write\` API key scope (Free tier and above; implies read).`,
      inputSchema: CreatePageInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (params: CreatePageInput) => {
      const hasTemplate = params.template_id !== undefined;
      const hasTree = params.puck_data !== undefined;
      if (hasTemplate === hasTree) {
        return {
          content: [
            {
              type: "text" as const,
              text: "Error: send either template_id (to clone a template) or puck_data (to build the page yourself), not both and not neither.",
            },
          ],
          isError: true,
        };
      }
      try {
        const page = await client.createPage({
          name: params.name,
          ...(params.template_id !== undefined && { template_id: params.template_id }),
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
