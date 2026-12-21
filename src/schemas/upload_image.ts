import { z } from "zod";

export const UploadImageInputSchema = z.object({
  url: z
    .string()
    .url()
    .max(2048)
    .startsWith("https://", { message: "Use an https:// link to the image file." })
    .describe(
      "Public https URL of the image file itself (JPEG, PNG, GIF or WebP, up to 5MB), not a web page that shows it. It must open without signing in.",
    ),
  alt_text: z
    .string()
    .max(1000)
    .optional()
    .describe("Alt text describing the image. Stored with it in the image library; still set `alt` / `imageAlt` in the template."),
}).strict();

export type UploadImageInput = z.infer<typeof UploadImageInputSchema>;
