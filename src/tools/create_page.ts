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
- \`puck_data\`: build the page yourself from a Puck content tree. Call
  \`brixus_get_page_block_schema\` first for the blocks and their exact fields.
  A broken tree is refused with a 422 that names the block at fault.

The reply lists \`warnings\`: fields a block ignores, links that will not work
and blocks that are not shown. The page is saved, but it will look wrong until
you fix them with \`brixus_update_page\` or \`brixus_update_page_blocks\`.

\`settings\` (the page's search and sharing details) can go with either.

Most visitors are on phones. Every block fits a phone screen by itself, except
your own code in \`PageCustomHTML\`: read its notes in the schema, and use it
only when no other block does the job. A template is a good starting point:
create a page from one, then change its text and images.

Do not make up prices, reviews or customer quotes. Ask for them, or leave them out.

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
          ...(params.slug !== undefined && { slug: params.slug }),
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
