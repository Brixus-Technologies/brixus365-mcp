import { z } from "zod";

const PageSeoSchema = z.object({
  title: z
    .string()
    .optional()
    .describe("Page title, shown in the browser tab, search results and link previews."),
  meta_description: z
    .string()
    .optional()
    .describe("Short description for search results and link previews."),
  og_image: z
    .string()
    .optional()
    .describe("Full https:// address of the image shown when the page link is shared."),
  canonical_url: z
    .string()
    .optional()
    .describe(
      "Full https:// address search engines should treat as the page's main address. Leave out to use the page's own address.",
    ),
  lang: z
    .string()
    .optional()
    .describe("Page language code, for example 'en'. Default 'en'."),
}).strict();

const PageSettingsSchema = z.object({
  seo: PageSeoSchema
    .optional()
    .describe("Search and sharing details. The page's title lives here, not in the content tree."),
}).strict();

export const CreatePageInputSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .describe("Page name (internal, not shown to visitors)."),
  slug: z
    .string()
    .min(3)
    .max(200)
    .optional()
    .describe(
      "The last part of the page's public address: 'spring-sale' gives https://pages.brixus365.com/spring-sale. " +
        "Lowercase letters, numbers and hyphens. Ask the user which address they want: it cannot change once the page is published. " +
        "Left out, it is made from `name` plus random characters. Refused if another page already uses it.",
    ),
  template_id: z
    .string()
    .uuid()
    .optional()
    .describe(
      "UUID of the page template to clone. Use `brixus_list_page_templates` " +
        "to discover a valid template ID. Send this OR `puck_data`, not both.",
    ),
  puck_data: z
    .record(z.unknown())
    .optional()
    .describe(
      "The page's content as a Puck JSON tree: " +
        '`{"root": {"props": {}}, "content": [blocks], "zones": {"<blockId>:<zoneName>": [blocks]}}`. ' +
        'Every block is `{"type": "PageHeading", "props": {"id": "<unique id>", "content": {...}, "styling": {...}}}`. ' +
        "`content` holds the top-level blocks, normally PageSection blocks. A block's children go in " +
        "`zones`, under the key `<parent block id>:<zone name>`: PageSection has the zone `content`, " +
        'PageColumns has `col-1`, `col-2` and so on, so a heading inside the section with id `hero` goes in `zones["hero:content"]`. ' +
        "Block ids must be unique across the whole tree. " +
        "The fields differ per block: get the exact names from `brixus_get_page_block_schema`, do not guess them. Send this OR `template_id`, not both. Capped at 2MB.",
    ),
  settings: PageSettingsSchema
    .optional()
    .describe("Page settings, such as the search and sharing title and description."),
}).strict();

export type CreatePageInput = z.infer<typeof CreatePageInputSchema>;
