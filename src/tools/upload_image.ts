import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { BrixusClient } from "../client.js";
import { mapToolErrorMessage } from "../errors.js";
import { UploadImageInputSchema, type UploadImageInput } from "../schemas/upload_image.js";

export function registerUploadImageTool(server: McpServer, client: BrixusClient): void {
  server.registerTool(
    "brixus_upload_image",
    {
      title: "Upload an image from a URL",
      description: `Put an image into the Brixus365 image library and get back a permanent URL to use in an
email template.

Which way to upload, best first:
1. The image is already online (a product photo on a store, an image on a website or CDN): pass its public
   https \`url\` to this tool.
2. The image is a file on your machine or in your code sandbox (you generated it, or the user gave it to
   you): use \`brixus_create_image_upload\` and run the command it gives you.
3. Only if neither works, in ChatGPT, whose code sandbox has no internet access: pass the file to this tool
   as \`file\` (for example /mnt/data/image.png). ChatGPT hands it over as a download link. ChatGPT only.
Never paste image data as base64 into a tool call.

Give \`url\` or \`file\`, not both. Brixus365 downloads the image itself, so a \`url\` must open without
signing in and point at the image file, not a page that shows it. JPEG, PNG, GIF or WebP, up to 5MB; large
JPEG, PNG and WebP images are resized to 2000px. An image already on assets.brixus365.com can be used as it
is. Limit: 60 image uploads per hour for the account (this tool and \`brixus_create_image_upload\` together).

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
      // ChatGPT swaps the file named in `file` for { download_url, file_id, ... }; other clients ignore this.
      _meta: { "openai/fileParams": ["file"] },
    },
    async (params: UploadImageInput) => {
      const { file, ...rest } = params;
      if (!file === !rest.url) {
        return {
          content: [{ type: "text" as const, text: "Give exactly one of `url` (a public https link to the image) or `file` (ChatGPT only)." }],
          isError: true,
        };
      }
      // Checked here, not with a schema pattern (OpenAI's file schema is fixed): an unswapped path such as
      // /mnt/data/image.png would otherwise spend one of the hourly uploads and come back as "use https".
      if (file && !(file.download_url.startsWith("https://") && file.download_url.length <= 2048)) {
        return {
          content: [{
            type: "text" as const,
            text: "The file wasn't handed over: only ChatGPT turns `file` into a download link, and it didn't here. Don't retry. Ask the user to upload the image in the Brixus365 editor and give you its URL.",
          }],
          isError: true,
        };
      }
      try {
        // A ChatGPT file is a temporary download link: the same server-side download as a url.
        const result = await client.uploadImageFromUrl({ ...rest, url: file ? file.download_url : rest.url! });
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
