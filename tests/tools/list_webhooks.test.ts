/**
 * brixus_list_webhooks through a real MCP client: the client rejects a tool
 * result whose structuredContent is an array, and the API returns an array.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";

import { BrixusClient } from "../../src/client.js";
import { registerListWebhooksTool } from "../../src/tools/list_webhooks.js";

describe("brixus_list_webhooks", () => {
  it.each([
    ["one subscription", [{ id: "whk_1", url: "https://example.com/hook" }]],
    ["no subscriptions", []],
  ])("returns a result the client accepts: %s", async (_name, rows) => {
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerListWebhooksTool(
      server,
      new BrixusClient({
        apiKey: "bx_preview_test_key",
        fetchFn: async () => Response.json(rows),
      }),
    );
    const client = new Client({ name: "test", version: "0.0.0" });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

    const result = await client.callTool({ name: "brixus_list_webhooks", arguments: {} });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ webhooks: rows });
  });
});
