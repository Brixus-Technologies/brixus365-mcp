import { describe, expect, it, vi } from "vitest";
import type { BrixusClient } from "../../src/client.js";
import { BrixusApiError } from "../../src/errors.js";
import { CreateImageUploadInputSchema } from "../../src/schemas/create_image_upload.js";
import { registerCreateImageUploadTool } from "../../src/tools/create_image_upload.js";

type Result = {
  content?: { text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};
type Handler = (args: Record<string, unknown>) => Promise<Result>;

const LINK = {
  uploadUrl: "https://app.test/api/v1/public/asset-uploads/tok",
  expiresAt: "2026-12-21T10:10:00Z",
};
const CURL = `curl -sS -F "file=@<path-to-image>" "${LINK.uploadUrl}"`;

function register(client: Partial<BrixusClient>) {
  const registerTool = vi.fn();
  registerCreateImageUploadTool(
    { registerTool } as unknown as Parameters<typeof registerCreateImageUploadTool>[0],
    client as BrixusClient,
  );
  const [name, config, handler] = registerTool.mock.calls[0] as [
    string,
    { description: string; inputSchema: unknown },
    Handler,
  ];
  return { name, config, handler };
}

describe("brixus_create_image_upload handler", () => {
  it("is registered under its name with the strict schema", () => {
    const { name, config } = register({});
    expect(name).toBe("brixus_create_image_upload");
    expect(config.inputSchema).toBe(CreateImageUploadInputSchema);
  });

  it("returns uploadUrl, expiresAt and a curl command", async () => {
    const createImageUploadLink = vi.fn(async () => LINK);
    const { handler } = register({ createImageUploadLink });

    const result = await handler({});

    expect(result.isError).toBeFalsy();
    expect(createImageUploadLink).toHaveBeenCalledWith({});
    expect(result.structuredContent).toEqual({ ...LINK, curlCommand: CURL });
    const text = result.content![0]!.text;
    expect(text).toContain(CURL);
    expect(text).toContain(LINK.expiresAt);
  });

  it("forwards alt_text", async () => {
    const createImageUploadLink = vi.fn(async () => LINK);
    const { handler } = register({ createImageUploadLink });
    await handler({ alt_text: "Logo" });
    expect(createImageUploadLink).toHaveBeenCalledWith({ alt_text: "Logo" });
  });

  it("maps an API error to an isError result", async () => {
    const createImageUploadLink = vi.fn(async () => {
      throw new BrixusApiError(503, {
        error: {
          code: "upload_links_unavailable",
          message: "Upload links are unavailable right now. Try again in a minute.",
          type: "api_error",
        },
      });
    });
    const { handler } = register({ createImageUploadLink });

    const result = await handler({});

    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("Upload links are unavailable right now");
  });
});

describe("CreateImageUploadInputSchema", () => {
  it("takes an optional alt_text and nothing else", () => {
    expect(CreateImageUploadInputSchema.safeParse({}).success).toBe(true);
    expect(CreateImageUploadInputSchema.safeParse({ alt_text: "Logo" }).success).toBe(true);
    expect(CreateImageUploadInputSchema.safeParse({ url: "https://x.test/a.png" }).success).toBe(false);
  });
});

describe("brixus_create_image_upload description", () => {
  const { config } = register({});

  it("routes to the other tool and says where cdnUrl goes", () => {
    expect(config.description).toContain("brixus_upload_image");
    expect(config.description).toContain("cdnUrl");
    expect(config.description).toContain("content.src");
    expect(config.description).toContain("content.imageUrl");
  });

  it("says the link works once, lasts 10 minutes and gives a curl command", () => {
    expect(config.description).toContain("ONCE");
    expect(config.description).toContain("10 minutes");
    expect(config.description).toContain("curl");
  });

  it("states the upload limit", () => {
    expect(config.description).toContain("60 image uploads per hour");
  });

  it("states the required scope in the form scopes.test.ts parses", () => {
    expect(config.description).toContain("Requires `templates:write` API key scope.");
  });
});
