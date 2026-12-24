import { z } from "zod";

export const GetPageInputSchema = z.object({
  page_id: z
    .string()
    .uuid()
    .describe(
      "UUID of the page to retrieve. Use `brixus_list_pages` to discover page IDs.",
    ),
  include_content: z
    .boolean()
    .optional()
    .describe("Set to false to leave out the content tree (`puckData`). Default true."),
}).strict();

export type GetPageInput = z.infer<typeof GetPageInputSchema>;
