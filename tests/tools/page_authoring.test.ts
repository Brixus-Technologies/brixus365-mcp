import { describe, expect, it, vi } from "vitest";
import type { BrixusClient } from "../../src/client.js";
import { BrixusApiError } from "../../src/errors.js";
import { CreatePageInputSchema } from "../../src/schemas/create_page.js";
import { PublishPageInputSchema } from "../../src/schemas/publish_page.js";
import { UpdatePageInputSchema } from "../../src/schemas/update_page.js";
import { registerCreatePageTool } from "../../src/tools/create_page.js";
import { registerGetPageTool } from "../../src/tools/get_page.js";
import { registerGetPageBlockSchemaTool } from "../../src/tools/get_page_block_schema.js";
import { registerGetPageAnalyticsTool } from "../../src/tools/get_page_analytics.js";
import { registerListPagesTool } from "../../src/tools/list_pages.js";
import { registerListPageTemplatesTool } from "../../src/tools/list_page_templates.js";
import { registerPublishPageTool } from "../../src/tools/publish_page.js";
import { registerUpdatePageTool } from "../../src/tools/update_page.js";
import { registerUpdatePageBlockTool } from "../../src/tools/update_page_block.js";

type Result = {
  content?: { text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};
type Handler = (args: Record<string, unknown>) => Promise<Result>;

const PAGE_ID = "123e4567-e89b-12d3-a456-426614174000";
const TEMPLATE_ID = "223e4567-e89b-12d3-a456-426614174000";
const TREE = { root: { props: {} }, content: [], zones: {} };

function register(
  registerFn: (server: never, client: BrixusClient) => void,
  client: Partial<BrixusClient>,
) {
  const registerTool = vi.fn();
  registerFn({ registerTool } as never, client as BrixusClient);
  const [name, config, handler] = registerTool.mock.calls[0] as [
    string,
    { description: string; inputSchema: unknown },
    Handler,
  ];
  return { name, config, handler };
}

describe("brixus_create_page", () => {
  it("is registered with the strict create schema", () => {
    const { name, config } = register(registerCreatePageTool, {});
    expect(name).toBe("brixus_create_page");
    expect(config.inputSchema).toBe(CreatePageInputSchema);
  });

  it("clones a template and forwards only what was sent", async () => {
    const createPage = vi.fn(async () => ({ id: PAGE_ID, status: "draft" }));
    const { handler } = register(registerCreatePageTool, { createPage });
    const result = await handler({ name: "Promo", template_id: TEMPLATE_ID });
    expect(result.isError).toBeFalsy();
    expect(createPage).toHaveBeenCalledWith({ name: "Promo", template_id: TEMPLATE_ID });
  });

  it("passes the chosen address on, and the warnings back", async () => {
    const createPage = vi.fn(async () => ({ id: PAGE_ID, warnings: ["content.url is ignored."], puckData: TREE }));
    const { handler } = register(registerCreatePageTool, { createPage });
    const result = await handler({ name: "Promo", slug: "spring-sale", puck_data: TREE });
    expect(createPage).toHaveBeenCalledWith({ name: "Promo", slug: "spring-sale", puck_data: TREE });
    expect(result.structuredContent).toEqual({ id: PAGE_ID, warnings: ["content.url is ignored."] });
  });

  it("builds from puck_data and settings", async () => {
    const createPage = vi.fn(async () => ({ id: PAGE_ID }));
    const { handler } = register(registerCreatePageTool, { createPage });
    const settings = { seo: { title: "Hi" } };
    await handler({ name: "Promo", puck_data: TREE, settings });
    expect(createPage).toHaveBeenCalledWith({ name: "Promo", puck_data: TREE, settings });
  });

  it("refuses both template_id and puck_data, or neither, without calling the API", async () => {
    const createPage = vi.fn();
    const { handler } = register(registerCreatePageTool, { createPage });
    for (const args of [
      { name: "x", template_id: TEMPLATE_ID, puck_data: TREE },
      { name: "x" },
    ]) {
      const result = await handler(args);
      expect(result.isError).toBe(true);
      expect(result.content![0]!.text).toContain("template_id");
    }
    expect(createPage).not.toHaveBeenCalled();
  });

  it("passes a 422 that names the bad block through to the caller", async () => {
    const createPage = vi.fn(async () => {
      throw new BrixusApiError(422, {
        error: {
          code: "validation_failed",
          message: "puckData.content[1] has an unknown block type 'Carousel'.",
          type: "invalid_request_error",
        },
      });
    });
    const { handler } = register(registerCreatePageTool, { createPage });
    const result = await handler({ name: "x", puck_data: TREE });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("puckData.content[1]");
  });

  it("describes the tree, the template route and the draft status", () => {
    const { config } = register(registerCreatePageTool, {});
    expect(config.description).toContain("Requires `pages:write` API key scope");
    expect(config.description).toContain("brixus_get_page");
    expect(config.description).toContain("DRAFT");
    expect(config.description).toContain("brixus_publish_page");
    expect(config.description).not.toContain("template-only");
    const field = CreatePageInputSchema.shape.puck_data.description ?? "";
    expect(field).toContain("zones");
    expect(field).toContain("<parent block id>:<zone name>");
    expect(field).toContain("unique");
  });
});

describe("brixus_update_page", () => {
  it("is registered with the strict update schema", () => {
    const { name, config } = register(registerUpdatePageTool, {});
    expect(name).toBe("brixus_update_page");
    expect(config.inputSchema).toBe(UpdatePageInputSchema);
  });

  it("passes only the provided fields to client.updatePage", async () => {
    const updatePage = vi.fn(async () => ({ id: PAGE_ID }));
    const { handler } = register(registerUpdatePageTool, { updatePage });
    await handler({ page_id: PAGE_ID, slug: "spring-sale", puck_data: TREE });
    expect(updatePage).toHaveBeenCalledWith(PAGE_ID, { slug: "spring-sale", puck_data: TREE });
  });

  it("requires at least one editable field and does not call the API", async () => {
    const updatePage = vi.fn();
    const { handler } = register(registerUpdatePageTool, { updatePage });
    const result = await handler({ page_id: PAGE_ID });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("at least one of name, slug, puck_data or settings");
    expect(updatePage).not.toHaveBeenCalled();
  });

  it("maps an API error to an isError result", async () => {
    const updatePage = vi.fn(async () => {
      throw new BrixusApiError(404, {
        error: { code: "page_not_found", message: "Page not found", type: "not_found" },
      });
    });
    const { handler } = register(registerUpdatePageTool, { updatePage });
    const result = await handler({ page_id: PAGE_ID, name: "x" });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("Page not found");
  });

  it("tells the client what editing does and does not do", () => {
    const { config } = register(registerUpdatePageTool, {});
    expect(config.description).toContain("Requires `pages:write` API key scope.");
    expect(config.description).toContain("Editing never makes anything public");
    expect(config.description).toContain("replaces the whole tree");
    expect(config.description).toContain("only be changed");
    expect(config.description).toContain("while the page is a draft");
  });

  it("accepts any one editable field, a uuid page_id, and nothing else", () => {
    for (const patch of [
      { name: "x" },
      { slug: "spring-sale" },
      { puck_data: TREE },
      { settings: { seo: { title: "t" } } },
    ]) {
      expect(UpdatePageInputSchema.safeParse({ page_id: PAGE_ID, ...patch }).success).toBe(true);
    }
    expect(UpdatePageInputSchema.safeParse({ name: "x" }).success).toBe(false);
    expect(UpdatePageInputSchema.safeParse({ page_id: "nope", name: "x" }).success).toBe(false);
    for (const extra of [{ status: "published" }, { template_id: TEMPLATE_ID }, { published_data: {} }]) {
      expect(UpdatePageInputSchema.safeParse({ page_id: PAGE_ID, name: "x", ...extra }).success).toBe(false);
    }
    expect(UpdatePageInputSchema.safeParse({ page_id: PAGE_ID, slug: "ab" }).success).toBe(false);
  });

  it("reuses the create shapes for name, puck_data and settings", () => {
    for (const patch of [
      { name: "" },
      { puck_data: "not an object" },
      { settings: { seo: { title: 5 } } },
      { settings: { unknown_setting: 1 } },
    ]) {
      expect(UpdatePageInputSchema.safeParse({ page_id: PAGE_ID, ...patch }).success).toBe(false);
      expect(CreatePageInputSchema.safeParse({ name: "ok", ...patch }).success).toBe(false);
    }
  });
});

describe("brixus_publish_page", () => {
  it("is registered with the page_id-only schema", () => {
    const { name, config } = register(registerPublishPageTool, {});
    expect(name).toBe("brixus_publish_page");
    expect(config.inputSchema).toBe(PublishPageInputSchema);
    expect(PublishPageInputSchema.safeParse({ page_id: PAGE_ID }).success).toBe(true);
    expect(PublishPageInputSchema.safeParse({ page_id: PAGE_ID, force: true }).success).toBe(false);
  });

  it("publishes and returns the page", async () => {
    const publishPage = vi.fn(async () => ({ id: PAGE_ID, status: "publishing" }));
    const { handler } = register(registerPublishPageTool, { publishPage });
    const result = await handler({ page_id: PAGE_ID });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ id: PAGE_ID, status: "publishing" });
    expect(publishPage).toHaveBeenCalledWith(PAGE_ID);
  });

  it("maps a not-publishable 422 and a 403 scope error to isError results", async () => {
    for (const [status, code, message] of [
      [422, "page_not_publishable", "This page has no content."],
      [403, "scope_required", "This API key does not have the scope this call needs."],
    ] as const) {
      const publishPage = vi.fn(async () => {
        throw new BrixusApiError(status, { error: { code, message, type: "invalid_request_error" } });
      });
      const { handler } = register(registerPublishPageTool, { publishPage });
      const result = await handler({ page_id: PAGE_ID });
      expect(result.isError).toBe(true);
      expect(result.content![0]!.text).toContain(message);
    }
  });

  it("says it makes the page public, is asynchronous, and needs its own scope", () => {
    const { config } = register(registerPublishPageTool, {});
    expect(config.description).toContain("Requires `pages:publish` API key scope");
    expect(config.description).toContain("PUBLIC");
    expect(config.description).toContain("check with the user");
    for (const status of ["publishing", "published", "publish_failed"]) {
      expect(config.description).toContain(status);
    }
    expect(config.description).toContain("brixus_get_page");
    expect(config.description).toContain("`pages:write` alone cannot publish");
  });
});

describe("page tool descriptions that used to say pages are template-only", () => {
  it("brixus_get_page lists the statuses and points at the block schema", () => {
    const { config } = register(registerGetPageTool, {});
    expect(config.description).toContain("publish_failed");
    expect(config.description).toContain("brixus_get_page_block_schema");
  });

  it("brixus_list_page_templates no longer claims templates are the only way", () => {
    const { config } = register(registerListPageTemplatesTool, {});
    expect(config.description).not.toContain("never from a raw");
    expect(config.description).not.toContain("THE way");
    expect(config.description).toContain("puck_data");
    expect(config.description).toContain("brixus_update_page");
  });
});

describe("page replies stay small enough to read", () => {
  const FULL = {
    id: PAGE_ID,
    status: "published",
    hasUnpublishedChanges: true,
    puckData: TREE,
    publishedData: TREE,
    previewHtml: "<!DOCTYPE html>",
  };
  const SUMMARY = { id: PAGE_ID, status: "published", hasUnpublishedChanges: true };
  const api = vi.fn(async () => FULL);

  it("create, update and publish answer without the page's content", async () => {
    for (const [registerFn, client, args] of [
      [registerCreatePageTool, { createPage: api }, { name: "x", puck_data: TREE }],
      [registerUpdatePageTool, { updatePage: api }, { page_id: PAGE_ID, puck_data: TREE }],
      [registerPublishPageTool, { publishPage: api }, { page_id: PAGE_ID }],
    ] as const) {
      const result = await register(registerFn, client).handler(args);
      expect(result.structuredContent).toEqual(SUMMARY);
      expect(JSON.parse(result.content![0]!.text)).toEqual(SUMMARY);
    }
  });

  it("brixus_get_page returns the saved tree once, or no tree at all", async () => {
    const { handler } = register(registerGetPageTool, { getPage: api });
    const full = await handler({ page_id: PAGE_ID });
    expect(full.structuredContent).toEqual({ ...SUMMARY, puckData: TREE });
    expect(JSON.parse(full.content![0]!.text)).toEqual({ ...SUMMARY, puckData: TREE });
    const status = await handler({ page_id: PAGE_ID, include_content: false });
    expect(status.structuredContent).toEqual(SUMMARY);
  });

  it("brixus_list_pages keeps the paging and drops each row's rendered page", async () => {
    const listPages = vi.fn(async () => ({ data: [FULL], total: 1, page: 1, limit: 20, totalPages: 1 }));
    const result = await register(registerListPagesTool, { listPages }).handler({});
    expect(result.structuredContent).toEqual({ data: [SUMMARY], total: 1, page: 1, limit: 20, totalPages: 1 });
  });

  it("brixus_get_page_analytics no longer says submissions are always 0", () => {
    const { config } = register(registerGetPageAnalyticsTool, {});
    expect(config.description).not.toContain("always returns 0");
  });
});

describe("brixus_get_page_block_schema", () => {
  const BLOCKS = { PageText: { label: "Text", fields: {} }, PageButton: { label: "Button", fields: {} } };
  const { handler } = register(registerGetPageBlockSchemaTool, {
    getPageBlocks: vi.fn(async () => ({ blocks: BLOCKS })),
  });

  it("returns every block, or only the ones asked for", async () => {
    expect((await handler({})).structuredContent).toEqual({ blocks: BLOCKS });
    expect((await handler({ block_types: ["PageButton"] })).structuredContent).toEqual({
      blocks: { PageButton: BLOCKS.PageButton },
    });
  });

  it("names the real blocks when one does not exist", async () => {
    const result = await handler({ block_types: ["PageCarousel"] });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("PageText, PageButton");
  });
});

describe("brixus_update_page_block", () => {
  const page = () => ({
    id: PAGE_ID,
    puckData: {
      root: { props: {} },
      content: [{ type: "PageSection", props: { id: "hero" } }],
      zones: {
        "hero:content": [
          { type: "PageHeading", props: { id: "title", content: { text: "Old", level: "1" }, styling: { align: "center" } } },
          { type: "PageFAQ", props: { id: "faq", items: [{ question: "a", answer: "b" }, { question: "c", answer: "d" }] } },
        ],
      },
    },
  });

  it("changes only the named props of a block inside a section", async () => {
    const updatePage = vi.fn(async (_id: string, _patch: Record<string, unknown>) => ({ id: PAGE_ID, warnings: [], puckData: TREE }));
    const { handler } = register(registerUpdatePageBlockTool, { getPage: vi.fn(async () => page()), updatePage });
    const result = await handler({
      page_id: PAGE_ID,
      block_id: "title",
      props: { id: "other", content: { text: "New" } },
    });
    expect(result.structuredContent).toEqual({ id: PAGE_ID, warnings: [] });

    const expected = page().puckData;
    expected.zones["hero:content"][0]!.props.content!.text = "New";
    expect(updatePage).toHaveBeenCalledWith(PAGE_ID, { puck_data: expected });
  });

  it("replaces a list whole", async () => {
    const updatePage = vi.fn(async (_id: string, _patch: Record<string, unknown>) => ({ id: PAGE_ID }));
    const { handler } = register(registerUpdatePageBlockTool, { getPage: vi.fn(async () => page()), updatePage });
    const items = [{ question: "e", answer: "f" }];
    await handler({ page_id: PAGE_ID, block_id: "faq", props: { items } });
    const sent = updatePage.mock.calls[0]![1] as { puck_data: ReturnType<typeof page>["puckData"] };
    expect(sent.puck_data.zones["hero:content"][1]!.props.items).toEqual(items);
  });

  it("lists the page's blocks, and saves nothing, when the id is wrong", async () => {
    const updatePage = vi.fn();
    const { handler } = register(registerUpdatePageBlockTool, { getPage: vi.fn(async () => page()), updatePage });
    const result = await handler({ page_id: PAGE_ID, block_id: "headline", props: {} });
    expect(result.isError).toBe(true);
    expect(result.content![0]!.text).toContain("title (PageHeading)");
    expect(updatePage).not.toHaveBeenCalled();
  });
});
