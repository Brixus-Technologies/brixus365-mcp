type Page = Record<string, unknown>;

/**
 * A page without its content. The API sends the draft tree, the published tree
 * and the rendered HTML with every page, each as big as the page itself: one
 * real page came to 115,000 characters, more than AI clients accept in a reply.
 */
export function pageSummary(page: Page): Page {
  const { puckData: _draft, publishedData: _live, previewHtml: _html, ...summary } = page;
  // null means this call did not check the content: only create and update do.
  if (summary.warnings === null) delete summary.warnings;
  return summary;
}
