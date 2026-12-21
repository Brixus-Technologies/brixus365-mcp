import { z } from "zod";
import { UploadImageInputSchema } from "./upload_image.js";

export const CreateImageUploadInputSchema = z.object({
  alt_text: UploadImageInputSchema.shape.alt_text,
}).strict();

export type CreateImageUploadInput = z.infer<typeof CreateImageUploadInputSchema>;
