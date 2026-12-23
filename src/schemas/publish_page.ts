import { z } from "zod";

export const PublishPageInputSchema = z.object({
  page_id: z
    .string()
    .uuid()
    .describe(
      "UUID of the page to publish. Use `brixus_list_pages` or `brixus_create_page` to obtain a page ID.",
    ),
}).strict();

export type PublishPageInput = z.infer<typeof PublishPageInputSchema>;
