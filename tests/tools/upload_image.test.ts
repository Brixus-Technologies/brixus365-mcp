import { describe, expect, it, vi } from "vitest";
import type { BrixusClient } from "../../src/client.js";
import { BrixusApiError } from "../../src/errors.js";
import { UploadImageInputSchema } from "../../src/schemas/upload_image.js";
import { registerUploadImageTool } from "../../src/tools/upload_image.js";

type Result = {
  content?: { text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};
type Handler = (args: Record<string, unknown>) => Promise<Result>;

const ASSET = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  fileType: "image/png",
  cdnUrl: "https://assets.example.test/tenants/t/assets/a/a.png",
  altText: "Red shoe",
};

function register(client: Partial<BrixusClient>) {
  const registerTool = vi.fn();
  registerUploadImageTool(
    { registerTool } as unknown as Parameters<typeof registerUploadImageTool>[0],
    client as BrixusClient,
  );
  const [name, config, handler] = registerTool.mock.calls[0] as [
    string,
    { description: string; inputSchema: unknown },
    Handler,
  ];
  return { name, config, handler };
}

describe("brixus_upload_image handler", () => {
  it("is registered under its name with the upload schema", () => {
    const { name, config } = register({});
    expect(name).toBe("brixus_upload_image");
    expect(config.inputSchema).toBe(UploadImageInputSchema);
  });

  it("forwards url and alt_text and returns the asset", async () => {
    const uploadImageFromUrl = vi.fn(async () => ASSET);
    const { handler } = register({ uploadImageFromUrl });

    const result = await handler({ url: "https://images.example.test/shoe.png", alt_text: "Red shoe" });

    expect(uploadImageFromUrl).toHaveBeenCalledWith({
      url: "https://images.example.test/shoe.png",
      alt_text: "Red shoe",
    });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual(ASSET);
    expect(JSON.parse(result.content![0]!.text)).toEqual(ASSET);
  });

  it("leaves alt_text out when it was not given", async () => {
    const uploadImageFromUrl = vi.fn(async () => ASSET);
    const { handler } = register({ uploadImageFromUrl });
    await handler({ url: "https://images.example.test/shoe.png" });
    expect(uploadImageFromUrl).toHaveBeenCalledWith({ url: "https://images.example.test/shoe.png" });
  });

  it("maps an API error to an isError result", async () => {
    const uploadImageFromUrl = vi.fn(async () => {
      throw new BrixusApiError(400, {
        error: {
          code: "image_download_failed",
          message: "That link answered HTTP 404, not an image.",
          type: "invalid_request_error",
        },
      });
    });
    const { handler } = register({ uploadImageFromUrl });

    const result = await handler({ url: "https://images.example.test/gone.png" });

    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("That link answered HTTP 404");
  });
});

describe("UploadImageInputSchema", () => {
  it("schema refuses http and non-URLs", () => {
    expect(UploadImageInputSchema.safeParse({ url: "http://x.test/a.png" }).success).toBe(false);
    expect(UploadImageInputSchema.safeParse({ url: "not a url" }).success).toBe(false);
    expect(UploadImageInputSchema.safeParse({}).success).toBe(false);
  });

  it("accepts an https URL with optional alt_text", () => {
    expect(UploadImageInputSchema.safeParse({ url: "https://x.test/a.png" }).success).toBe(true);
    expect(UploadImageInputSchema.safeParse({ url: "https://x.test/a.png", alt_text: "A" }).success).toBe(true);
  });

  it("refuses unknown fields (strict)", () => {
    expect(UploadImageInputSchema.safeParse({ url: "https://x.test/a.png", folder: "x" }).success).toBe(false);
  });
});

describe("brixus_upload_image description", () => {
  const { config } = register({});

  it("routes to the other tool and says where cdnUrl goes", () => {
    expect(config.description).toContain("brixus_create_image_upload");
    expect(config.description).toContain("cdnUrl");
    expect(config.description).toContain("content.src");
    expect(config.description).toContain("content.imageUrl");
  });

  it("states the upload limit", () => {
    expect(config.description).toContain("60 image uploads per hour");
  });

  it("states the required scope in the form scopes.test.ts parses", () => {
    expect(config.description).toContain("Requires `templates:write` API key scope.");
  });
});
