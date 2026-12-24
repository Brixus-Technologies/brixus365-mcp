import { z } from "zod";

export const UpdatePageBlockInputSchema = z.object({
  page_id: z
    .string()
    .uuid()
    .describe("UUID of the page to edit. Use `brixus_list_pages` to discover page IDs."),
  block_id: z
    .string()
    .min(1)
    .describe("The block's `props.id` in the page's `puckData` (see `brixus_get_page`)."),
  props: z
    .record(z.unknown())
    .describe(
      'Only the props to change, for example `{"content": {"text": "New headline"}}`. ' +
        "Objects are merged, so fields you leave out stay as they are. A list (such as `items`) replaces the whole list. " +
        "The block's id cannot change.",
    ),
}).strict();

export type UpdatePageBlockInput = z.infer<typeof UpdatePageBlockInputSchema>;
