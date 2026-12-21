import { z } from "zod";

// A file ChatGPT hands over (OpenAI Apps SDK `_meta["openai/fileParams"]`): ChatGPT swaps a file from the
// chat or its code sandbox for this object. OpenAI rejects the tool unless all four properties are declared
// and exactly download_url and file_id are required. Not .strict(): a field ChatGPT adds later is dropped,
// not refused (clients still see additionalProperties: false, as in OpenAI's example).
const ChatGptFileSchema = z.object({
  download_url: z.string().describe("Temporary download link to the file. ChatGPT fills this in."),
  file_id: z.string().describe("ChatGPT's id for the file. ChatGPT fills this in."),
  mime_type: z.string().optional().describe("The file's type, if ChatGPT gives it."),
  file_name: z.string().optional().describe("The file's name, if ChatGPT gives it."),
});

export const UploadImageInputSchema = z.object({
  url: z
    .string()
    .url()
    .max(2048)
    .startsWith("https://", { message: "Use an https:// link to the image file." })
    .optional()
    .describe(
      "Public https URL of the image file itself (JPEG, PNG, GIF or WebP, up to 5MB), not a web page that shows it. It must open without signing in. Give this or `file`, not both.",
    ),
  file: ChatGptFileSchema.optional().describe(
    "ChatGPT only, and only when `url` and brixus_create_image_upload can't work: the image file from the chat or your code sandbox (for example /mnt/data/image.png). ChatGPT hands it over as a download link. Give this or `url`, not both.",
  ),
  alt_text: z
    .string()
    .max(1000)
    .optional()
    .describe("Alt text describing the image. Stored with it in the image library; still set `alt` / `imageAlt` in the template."),
}).strict();

export type UploadImageInput = z.infer<typeof UploadImageInputSchema>;
