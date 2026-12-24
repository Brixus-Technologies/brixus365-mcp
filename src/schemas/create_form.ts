import { z } from "zod";

const SuccessBehaviorSchema = z.object({
  type: z
    .enum(["message", "redirect"])
    .optional()
    .describe("What happens after a successful submission. Default 'message'."),
  message: z
    .string()
    .optional()
    .describe("Text shown to the submitter when type is 'message'."),
  redirect_url: z
    .string()
    .optional()
    .describe("URL to redirect the submitter to when type is 'redirect'."),
}).strict();

const BotProtectionSettingsSchema = z.object({
  honeypot: z
    .boolean()
    .optional()
    .describe("Enable a hidden honeypot field to catch bots. Default true."),
  min_fill_seconds: z
    .number()
    .int()
    .min(0)
    .max(30)
    .optional()
    .describe(
      "Minimum seconds a human must take to fill and submit the form before it's accepted as non-bot. Default 2.",
    ),
}).strict();

const FormSettingsSchema = z.object({
  success_behavior: SuccessBehaviorSchema
    .optional()
    .describe("What happens after a successful submission."),
  target_group_id: z
    .string()
    .uuid()
    .optional()
    .describe("UUID of the contact group new submitters are added to."),
  target_tag_ids: z
    .array(z.string().uuid())
    .optional()
    .describe("UUIDs of tags applied to new submitters."),
  double_opt_in: z
    .boolean()
    .optional()
    .describe(
      "Require double opt-in confirmation for new submitters. Omit to use the tenant's default.",
    ),
  consent_text: z
    .string()
    .optional()
    .describe("Label text shown next to the consent checkbox. The checkbox is drawn under the form when consent_required is true; do not add a Checkbox block for it."),
  consent_required: z
    .boolean()
    .optional()
    .describe("Require the consent checkbox to be checked before submitting. Default false."),
  bot_protection: BotProtectionSettingsSchema
    .optional()
    .describe("Spam/bot protection settings."),
}).strict();

export const CreateFormInputSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .describe("Form name (internal, shown in the dashboard)."),
  form_type: z
    .enum(["inline", "hosted"])
    .optional()
    .describe(
      "Form delivery type: 'inline' (embedded in a page or email) or 'hosted' (standalone page at a Brixus-hosted URL). Default 'inline'.",
    ),
  puck_data: z
    .record(z.unknown())
    .optional()
    .describe(
      "The form's fields as a Puck JSON tree. A working signup form: " +
        '`{"root": {"props": {}}, "content": [' +
        '{"type": "TextField", "props": {"id": "email", "content": {"label": "Email", "placeholder": "you@example.com", "fieldType": "email"}, "settings": {"required": true, "mapsTo": "email"}, "styling": {"inputFontSize": "16px"}}}, ' +
        '{"type": "SubmitButton", "props": {"id": "submit", "content": {"label": "Subscribe"}, "styling": {"align": "full", "backgroundColor": "#2563eb", "textColor": "#ffffff"}}}' +
        '], "zones": {}}`. ' +
        "To publish, a form needs a field with `settings.mapsTo` 'email', or one with 'phone' (or one of each, never two of the same), and a SubmitButton. " +
        "`mapsTo` also takes 'name', or 'none' for any other question. `fieldType` is text, email, phone, name, url or number. " +
        "Other blocks: Heading and Text (`content.text`), TextArea, Select, Checkbox (`content.label`). " +
        "Keep `inputFontSize` at 16px or more: iPhones zoom in on anything smaller. " +
        "Omit to create an empty draft you fill in later in Brixus365. Capped at 2MB.",
    ),
  settings: FormSettingsSchema
    .optional()
    .describe(
      "Form behavior settings: success behavior, target contact group/tags, double opt-in, consent, and bot protection. Omit any field to use its default.",
    ),
}).strict();

export type CreateFormInput = z.infer<typeof CreateFormInputSchema>;
