import { z } from "zod";
import { CreatePageInputSchema } from "./create_page.js";

// Reuse the create tool's field shapes so create and update cannot drift.
// Only the descriptions are restated: "send this OR template_id" is wrong here.
const { name, puck_data, settings } = CreatePageInputSchema.shape;

export const UpdatePageInputSchema = z.object({
  page_id: z
    .string()
    .uuid()
    .describe("UUID of the page to edit. Use `brixus_list_pages` or `brixus_create_page` to obtain a page ID."),
  name: name.optional().describe("New page name (internal, not shown to visitors)."),
  slug: z
    .string()
    .min(3)
    .max(200)
    .optional()
    .describe(
      "New slug: the last part of the page's public address (`publicUrl`). Lowercase letters, numbers and hyphens, 3 to 200 characters. Only works while the page is a draft; a published page's address cannot change. Refused if another page already uses it.",
    ),
  puck_data: puck_data.describe(
    "New content tree. REPLACES the whole tree, so send the complete tree, not a fragment: fetch the current one with `brixus_get_page`, change it, and send it back. Same structure as in `brixus_create_page`. To change one block, use `brixus_update_page_blocks` instead. Capped at 2MB.",
  ),
  settings: settings.describe(
    "Page settings to change. Merged into the existing settings, so any setting you omit keeps its current value.",
  ),
}).strict();

export type UpdatePageInput = z.infer<typeof UpdatePageInputSchema>;
