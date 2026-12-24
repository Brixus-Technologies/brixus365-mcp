/**
 * Error handling for the Brixus MCP server.
 *
 * The Brixus API emits a unified envelope:
 *
 *   { "error": { "code": "<machine_code>",
 *                "message": "<human>",
 *                "type": "<category>",
 *                ...optional extras
 *              } }
 *
 * We parse it into ``BrixusApiError`` with the original ``code`` and
 * ``extras`` preserved so tool handlers can produce actionable messages
 * for the LLM.
 */

export interface BrixusErrorEnvelope {
  error: {
    code: string;
    message: string;
    type: string;
    upgrade_url?: string;
    dashboard_url?: string;
    retry_after_seconds?: number;
    details?: unknown;
    [key: string]: unknown;
  };
}

export class BrixusApiError extends Error {
  public readonly code: string;
  public readonly type: string;
  public readonly status: number;
  public readonly extras: Record<string, unknown>;

  constructor(
    status: number,
    envelope: BrixusErrorEnvelope,
  ) {
    super(envelope.error.message);
    this.name = "BrixusApiError";
    this.status = status;
    this.code = envelope.error.code;
    this.type = envelope.error.type;
    const { code: _c, message: _m, type: _t, ...rest } = envelope.error;
    this.extras = rest;
  }
}

/**
 * Map a caught error to the text body of an MCP tool error response.
 */
export function mapToolErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === "BrixusTimeoutError") {
    return (
      `Error (timeout): ${error.message}\n\n` +
      "Fix: wait a moment and retry. If this persists, check " +
      "https://status.brixus365.com for incidents."
    );
  }

  if (error instanceof BrixusApiError) {
    switch (error.code) {
      case "invalid_api_key":
      case "missing_api_key":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          // Most users connect through the hosted connector (OAuth), where the key is ours to
          // mint: reconnecting issues a fresh one. Self-hosted users set the env var.
          "Fix: reconnect Brixus365 in your Claude settings (in ChatGPT, its " +
          "apps settings) and log in again. Running this MCP server yourself? " +
          "Set BRIXUS365_API_KEY in its config to a key from " +
          "https://brixus365.com/developers."
        );

      case "key_revoked_upgrade": {
        const url = (error.extras.dashboard_url as string | undefined)
          ?? "https://app.brixus365.com/settings/api-keys";
        return (
          `Error (${error.code}): Your preview-tier API key was revoked ` +
          `when the account upgraded.\n\nFix: visit ${url} and copy the ` +
          "new bx_live_ key into your BRIXUS365_API_KEY env var."
        );
      }

      case "upgrade_required": {
        const url = (error.extras.upgrade_url as string | undefined)
          ?? "https://app.brixus365.com/auth/upgrade";
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          `Fix: upgrade your preview account to the free tier at ${url}.`
        );
      }

      case "tier_suspended":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: your tenant has been auto-suspended for abuse-signal " +
          "violations. Contact support@brixus365.com to review."
        );

      case "rate_limit_exceeded":
      case "daily_limit_exceeded":
      case "monthly_limit_exceeded": {
        const wait = error.extras.retry_after_seconds as number | undefined;
        const waitHint = wait ? ` Retry after ${wait}s.` : "";
        return (
          `Error (${error.code}): ${error.message}${waitHint}\n\n` +
          "Fix: reduce send rate, or upgrade your tier for higher limits."
        );
      }

      case "daily_quota_partial": {
        const willSendNow = error.extras.will_send_now as number | undefined;
        const willDefer = error.extras.will_defer as number | undefined;
        const fix =
          willSendNow && willSendNow > 0
            ? `Fix: retry \`brixus_send_campaign\` with acknowledge_quota_overage: true ` +
              `to send the ${willSendNow} that fit today. The campaign will then pause ` +
              `for the remaining ${willDefer ?? "rest"} -- resuming them requires the ` +
              `dashboard or a direct API call (no MCP tool for that yet).`
            : "Fix: no quota remains today -- do not retry. Try again tomorrow or " +
              "schedule the campaign.";
        return `Error (${error.code}): ${error.message}\n\n${fix}`;
      }

      case "template_not_found":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: verify the template ID is correct. For starter templates, " +
          "use `brixus_list_starter_templates` to find valid slugs."
        );

      case "message_not_found":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: check the message ID. Use `brixus_list_emails` to find valid IDs."
        );

      case "message_already_dispatched":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: only emails in 'scheduled' status can be cancelled."
        );

      case "attachment_type_not_allowed":
      case "attachment_too_large":
      case "too_many_attachments":
        return `Error (${error.code}): ${error.message}`;

      case "campaign_not_found":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: use `brixus_list_campaigns` to find valid campaign IDs."
        );

      case "scope_required":
        // The backend message already names the missing scope/permission
        // and (for the resolved-permission path) lists the granting
        // scopes. We trust it verbatim and only append a URL hint, so
        // this handler stays generic across all scope-gated endpoints
        // (campaigns, domains, webhooks, etc).
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          // Same split as invalid_api_key: connector users have no key of their own to edit.
          "Fix: reconnect Brixus365 in your Claude settings (in ChatGPT, its " +
          "apps settings) and allow this permission when asked. Using your own API " +
          "key? Add one of the listed scopes at " +
          "https://app.brixus365.com/settings/api-keys. " +
          "Some permissions, such as publishing pages and campaigns, need a paid plan."
        );

      case "api_key_required":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: this endpoint requires API key auth, not a JWT session."
        );

      case "jwt_required":
        return (
          `Error (${error.code}): ${error.message}\n\n` +
          "Fix: this endpoint requires JWT (dashboard) auth, not an API key."
        );

      case "invalid_recipient":
      case "missing_field":
      case "multiple_modes":
      case "variable_validation_failed":
        return `Error (${error.code}): ${error.message}`;

      default:
        return `Error (${error.code}, ${error.type}): ${error.message}`;
    }
  }

  if (error instanceof Error) {
    return `Error (network): ${error.message}`;
  }
  return `Error: ${String(error)}`;
}
