import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import {
  CreateImageUploadInputSchema,
  type CreateImageUploadInput,
} from "../schemas/create_image_upload.js";

export function registerCreateImageUploadTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_create_image_upload",
    {
      title: "Get a one-time link to upload an image file",
      description: `Get a one-time link to upload an image FILE (from your machine or code sandbox) into the
Brixus365 image library. Use this when you have the image as a local file. If it is already at a public
https URL, use \`brixus_upload_image\` instead (one step). Never paste image data as base64 into a tool call.

1. Call this tool. It returns \`uploadUrl\`, \`expiresAt\` and a ready \`curl\` command.
2. Run the command from your code sandbox or terminal, replacing <path-to-image> with the file's path.
   No API key is needed: the link itself is the credential. It works ONCE and expires after 10 minutes.
3. The command prints the stored image as JSON. Put its \`cdnUrl\` into the template, in \`EmailImage\`
   \`content.src\` or \`EmailHero\` \`content.imageUrl\`, then save with \`brixus_update_email_template\`
   (or \`brixus_create_email_template\`). The URL does not expire.

JPEG, PNG, GIF or WebP, up to 5MB. If the upload is refused (wrong type, too big, expired) the link is used
up: call this tool again for a new one. If your sandbox cannot reach the upload URL, host the image
somewhere public and use \`brixus_upload_image\`. Limit: 60 image uploads per hour for the account (this
tool and \`brixus_upload_image\` together).

Requires \`templates:write\` API key scope.`,
      inputSchema: CreateImageUploadInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false, // each call makes a new link
        openWorldHint: true,
      },
    },
    async (params: CreateImageUploadInput) => {
      try {
        const link = await client.createImageUploadLink({
          ...(params.alt_text !== undefined && { alt_text: params.alt_text }),
        });
        const curlCommand = `curl -sS -F "file=@<path-to-image>" "${link.uploadUrl}"`;
        const text = [
          `Upload link ready. It works once and expires at ${link.expiresAt}.`,
          "",
          "Run this, replacing <path-to-image> with the image file's path:",
          "",
          curlCommand,
          "",
          'The response is JSON for the stored image. Put its "cdnUrl" into the template and save it.',
        ].join("\n");
        return {
          content: [{ type: "text" as const, text }],
          structuredContent: { uploadUrl: link.uploadUrl, expiresAt: link.expiresAt, curlCommand },
        };
      } catch (error) {
        return { content: [{ type: "text" as const, text: mapToolErrorMessage(error) }], isError: true };
      }
    },
  );
}
