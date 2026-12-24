import { z } from "zod";

export const GetPageBlockSchemaInputSchema = z.object({
  block_types: z
    .array(z.string())
    .optional()
    .describe("Only these blocks, for example ['PageSection', 'PageButton']. Omit to get all of them."),
}).strict();

export type GetPageBlockSchemaInput = z.infer<typeof GetPageBlockSchemaInputSchema>;
