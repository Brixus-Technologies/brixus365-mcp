import { describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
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

const CHATGPT_FILE = {
  download_url: "https://files.example.test/file_1?sig=abc",
  file_id: "file_1",
  mime_type: "image/png",
  file_name: "image.png",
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

  it("uploads a ChatGPT file through its download link", async () => {
    const uploadImageFromUrl = vi.fn(async () => ASSET);
    const { handler } = register({ uploadImageFromUrl });

    const result = await handler({ file: CHATGPT_FILE, alt_text: "Red shoe" });

    expect(uploadImageFromUrl).toHaveBeenCalledWith({ url: CHATGPT_FILE.download_url, alt_text: "Red shoe" });
    expect(result.structuredContent).toEqual(ASSET);
  });

  it("refuses url and file together, and neither, without calling the API", async () => {
    const uploadImageFromUrl = vi.fn(async () => ASSET);
    const { handler } = register({ uploadImageFromUrl });

    for (const args of [{ url: "https://images.example.test/shoe.png", file: CHATGPT_FILE }, {}]) {
      const result = await handler(args);
      expect(result.isError).toBe(true);
      expect(result.content![0]!.text).toContain("exactly one of");
    }
    expect(uploadImageFromUrl).not.toHaveBeenCalled();
  });

  it("refuses a file ChatGPT didn't hand over, without spending an upload", async () => {
    const uploadImageFromUrl = vi.fn(async () => ASSET);
    const { handler } = register({ uploadImageFromUrl });

    for (const download_url of ["/mnt/data/image.png", "file:///tmp/a.png", "http://x.test/a.png", "https://x.test/" + "a".repeat(2040)]) {
      const result = await handler({ file: { download_url, file_id: "file_1" } });
      expect(result.isError).toBe(true);
      expect(result.content![0]!.text).toContain("Don't retry");
    }
    expect(uploadImageFromUrl).not.toHaveBeenCalled();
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
  });

  it("takes a ChatGPT file, which needs its download_url and file_id", () => {
    expect(UploadImageInputSchema.safeParse({ file: CHATGPT_FILE }).success).toBe(true);
    expect(UploadImageInputSchema.safeParse({ file: { file_id: "file_1" } }).success).toBe(false);
    // ChatGPT didn't swap the path for a file: refused, not uploaded
    expect(UploadImageInputSchema.safeParse({ file: "/mnt/data/image.png" }).success).toBe(false);
  });
});

describe("brixus_upload_image as clients see it", () => {
  it("lists `file` the way ChatGPT requires for a file input", async () => {
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerUploadImageTool(server, {} as BrixusClient);
    const client = new Client({ name: "test-client", version: "0.0.0" });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

    const { tools } = await client.listTools();
    const tool = tools.find((t) => t.name === "brixus_upload_image")!;
    const file = (tool.inputSchema.properties as Record<string, { properties: object; required: string[] }>).file!;

    // OpenAI rejects the tool unless all four are declared and exactly these two are required.
    expect(Object.keys(file.properties).sort()).toEqual(["download_url", "file_id", "file_name", "mime_type"]);
    expect([...file.required].sort()).toEqual(["download_url", "file_id"]);
    expect(tool._meta).toEqual({ "openai/fileParams": ["file"] });
    expect(tool.inputSchema.required ?? []).toEqual([]); // url or file, checked in the handler
    await client.close();
  });
});

describe("brixus_upload_image description", () => {
  const { config } = register({});

  it("states the required scope in the form scopes.test.ts parses", () => {
    expect(config.description).toContain("Requires `templates:write` API key scope.");
  });
});
