import { z } from "zod";

export const UpdatePageBlocksInputSchema = z.object({
  page_id: z
    .string()
    .uuid()
    .describe("UUID of the page to edit. Use `brixus_list_pages` to discover page IDs."),
  blocks: z
    .record(z.record(z.unknown()))
    .refine((blocks) => Object.keys(blocks).length > 0, "Name at least one block.")
    .describe(
      "The blocks to change, by their `props.id` in the page's `puckData` (see `brixus_get_page`), each with only the props to change. " +
        'For example `{"title": {"content": {"text": "New headline"}}, "cta": {"content": {"href": "#signup"}}}`. ' +
        "Objects are merged, so a field you leave out stays as it is. `null` removes a field. " +
        "A list (such as `items`) replaces the whole list. A block's id cannot change.",
    ),
}).strict();

export type UpdatePageBlocksInput = z.infer<typeof UpdatePageBlocksInputSchema>;
