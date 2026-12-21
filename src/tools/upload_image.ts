import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { UploadImageInputSchema, type UploadImageInput } from "../schemas/upload_image.js";

export function registerUploadImageTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_upload_image",
    {
      title: "Upload an image from a URL",
      description: `Put an image into the Brixus365 image library from a public https URL, and get back a
permanent URL to use in an email template.

Use this when the image is already online (a product photo on a store, an image on a website or CDN).
If the image is a file on your machine or in your code sandbox (you generated it, or the user gave it
to you), use \`brixus_create_image_upload\` instead. Never paste image data as base64 into a tool call.

Brixus365 downloads the image itself, so the URL must open without signing in and point at the image
file, not a page that shows it. JPEG, PNG, GIF or WebP, up to 5MB; large images are resized to 2000px.
An image already on assets.brixus365.com can be used as it is. Limit: 60 image uploads per hour for the
account (this tool and \`brixus_create_image_upload\` together).

Returns the stored image. Put its \`cdnUrl\` into the template, in \`EmailImage\` \`content.src\` or
\`EmailHero\` \`content.imageUrl\`, with alt text in \`content.alt\` / \`content.imageAlt\`. Then save
with \`brixus_create_email_template\` or \`brixus_update_email_template\`. The URL does not expire.

Requires \`templates:write\` API key scope.`,
      inputSchema: UploadImageInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false, // each call stores a new image
        openWorldHint: true,
      },
    },
    async (params: UploadImageInput) => {
      try {
        const result = await client.uploadImageFromUrl({
          url: params.url,
          ...(params.alt_text !== undefined && { alt_text: params.alt_text }),
        });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        };
      } catch (error) {
        return { content: [{ type: "text" as const, text: mapToolErrorMessage(error) }], isError: true };
      }
    },
  );
}
