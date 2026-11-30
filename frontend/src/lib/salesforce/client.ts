import {
  CrmError,
  instanceUrl,
  salesforceId,
  type SalesforceConfig,
} from "./core";

export type Tokens = {
  access_token: string;
  refresh_token?: string;
  instance_url: string;
  scope?: string;
  id?: string;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  instance: string;
};

const RECONNECT = () =>
  new CrmError(
    "reconnect_required",
    "Salesforce authorization expired. Reconnect Salesforce.",
    409,
  );

export class SalesforceClient {
  constructor(
    private settings: SalesforceConfig,
    private fetcher: typeof fetch = fetch,
  ) {}
  private async request(url: string, init: RequestInit): Promise<Response> {
    return this.fetcher(url, {
      ...init,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  }
  private async token(params: Record<string, string>): Promise<Tokens> {
    let response: Response;

    try {
      response = await this.request(
        `${this.settings.loginBaseUrl}/services/oauth2/token`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            ...params,
            client_id: this.settings.clientId,
            client_secret: this.settings.clientSecret,
          }),
        },
      );
    } catch {
      throw RECONNECT();
    }

    if (!response.ok) throw RECONNECT();
    let body: Tokens;

    try {
      body = await response.json();
    } catch {
      throw RECONNECT();
    }

    if (
      typeof body.access_token !== "string" ||
      !body.access_token ||
      (body.refresh_token !== undefined &&
        typeof body.refresh_token !== "string")
    )
      throw RECONNECT();

    // Some refresh responses omit instance_url; retain the validated original below.
    if (body.instance_url) body.instance_url = instanceUrl(body.instance_url);

    return body;
  }
  exchange(code: string, verifier: string) {
    return this.token({
      grant_type: "authorization_code",
      code,
      redirect_uri: this.settings.redirectUri,
      code_verifier: verifier,
    });
  }
  async identity(tokens: Tokens): Promise<{ orgId: string; userId: string }> {
    // Salesforce's token-response identity URL identifies org/user independently of hostname.
    let url: URL;

    try {
      url = new URL(tokens.id || "");
      instanceUrl(url.origin);
    } catch {
      throw RECONNECT();
    }

    const parts = url.pathname.split("/");

    if (
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash ||
      parts.length !== 4 ||
      parts[1] !== "id" ||
      !salesforceId(parts[2]) ||
      !parts[2].startsWith("00D") ||
      !salesforceId(parts[3]) ||
      !parts[3].startsWith("005")
    )
      throw RECONNECT();

    return { orgId: parts[2], userId: parts[3] };
  }
  async createLead(
    session: Session,
    payload: Record<string, string>,
    persist: (tokens: Tokens) => Promise<void>,
  ): Promise<{ id: string; instance: string }> {
    let current = { ...session, instance: instanceUrl(session.instance) };

    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response;

      try {
        response = await this.request(
          `${current.instance}/services/data/v${this.settings.apiVersion}/sobjects/Lead/`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${current.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          },
        );
      } catch {
        throw new CrmError(
          "export_uncertain",
          "Salesforce may have received this lead. Check Salesforce before contacting support to resolve this export.",
          409,
        );
      }

      let body;

      try {
        body = await response.json();
      } catch {
        throw new CrmError(
          "export_uncertain",
          "Salesforce returned an unreadable result. Check Salesforce before retrying.",
          409,
        );
      }

      if (response.ok) {
        if (
          !body.success ||
          !salesforceId(body.id) ||
          !body.id.startsWith("00Q")
        )
          throw new CrmError(
            "export_uncertain",
            "Salesforce returned an unconfirmed result. Check Salesforce before retrying.",
            409,
          );

        return { id: body.id, instance: current.instance };
      }

      const code = Array.isArray(body) ? body[0]?.errorCode : null;

      if (response.status === 401 && code === "INVALID_SESSION_ID") {
        if (attempt) throw RECONNECT();

        const tokens = await this.token({
          grant_type: "refresh_token",
          refresh_token: current.refreshToken,
        });

        tokens.instance_url = instanceUrl(
          tokens.instance_url || current.instance,
        );
        // Persist rotated tokens before the single retry, while holding the DB connection lease.
        await persist(tokens);
        current = {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token || current.refreshToken,
          instance: tokens.instance_url,
        };
        continue;
      }

      if (response.status >= 500 || response.status === 408)
        throw new CrmError(
          "export_uncertain",
          "Salesforce could not confirm this export. Check Salesforce before retrying.",
          409,
        );

      const reasons: Record<string, string> = {
        REQUIRED_FIELD_MISSING: "required fields are missing",
        STRING_TOO_LONG: "a field exceeds its length limit",
        INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST:
          "a field does not match your organization's allowed values",
        FIELD_CUSTOM_VALIDATION_EXCEPTION:
          "your organization has a validation rule that this lead does not satisfy",
        DUPLICATES_DETECTED:
          "your Salesforce duplicate rules found an existing lead",
        INSUFFICIENT_ACCESS_OR_READONLY:
          "the connected Salesforce user cannot create Leads",
        INVALID_FIELD:
          "a mapped field is unavailable to the connected Salesforce user",
        REQUEST_LIMIT_EXCEEDED: "the organization's API limit was reached",
      };

      throw new CrmError(
        "salesforce_validation",
        `Salesforce rejected this lead: ${reasons[code] || "check the connected user's Lead permissions and validation rules"}.`,
        422,
      );
    }

    throw RECONNECT();
  }
}
