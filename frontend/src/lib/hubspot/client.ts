import { CrmError } from "@/lib/salesforce/core";
import type { HubSpotConfig } from "./core";
import { hubspotPortalId } from "./core";

export type HubSpotTokens = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
};

export type HubSpotSession = {
  accessToken: string;
  refreshToken: string;
};

export type HubSpotIdentity = {
  portalId: string;
  userId: string;
};

const RECONNECT = () =>
  new CrmError(
    "reconnect_required",
    "HubSpot authorization expired. Reconnect HubSpot.",
    409,
  );

export class HubSpotClient {
  constructor(
    private settings: HubSpotConfig,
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
  private async token(params: Record<string, string>): Promise<HubSpotTokens> {
    let response: Response;

    try {
      response = await this.request(this.settings.tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          ...params,
          client_id: this.settings.clientId,
          client_secret: this.settings.clientSecret,
        }),
      });
    } catch {
      throw RECONNECT();
    }

    if (!response.ok) throw RECONNECT();
    let body: HubSpotTokens;

    try {
      body = await response.json();
    } catch {
      throw RECONNECT();
    }

    if (
      typeof body.access_token !== "string" ||
      !body.access_token ||
      (body.refresh_token !== undefined && typeof body.refresh_token !== "string")
    )
      throw RECONNECT();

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
  refresh(refreshToken: string) {
    return this.token({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
  }
  async identity(accessToken: string): Promise<HubSpotIdentity> {
    let response: Response;

    try {
      response = await this.request(
        `${this.settings.apiBase}/oauth/v1/access-tokens/${accessToken}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
    } catch {
      throw RECONNECT();
    }

    if (!response.ok) throw RECONNECT();
    let body: { hub_id?: unknown; user_id?: unknown };

    try {
      body = await response.json();
    } catch {
      throw RECONNECT();
    }

    const portalId = String(body.hub_id ?? "");
    const userId = String(body.user_id ?? "");

    if (!hubspotPortalId(portalId) || !userId)
      throw RECONNECT();

    return { portalId, userId };
  }
  async api(
    session: HubSpotSession,
    path: string,
    init: RequestInit,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ): Promise<Response> {
    let current = { ...session };

    for (let attempt = 0; attempt < 2; attempt++) {
      let response: Response;

      try {
        response = await this.request(`${this.settings.apiBase}${path}`, {
          ...init,
          headers: {
            Authorization: `Bearer ${current.accessToken}`,
            "Content-Type": "application/json",
            ...(init.headers || {}),
          },
        });
      } catch {
        throw new CrmError(
          "export_uncertain",
          "HubSpot may have received this lead. Check HubSpot before retrying.",
          409,
        );
      }

      if (response.status === 401 && attempt === 0) {
        const tokens = await this.refresh(current.refreshToken);
        await persist(tokens);
        current = {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token || current.refreshToken,
        };
        continue;
      }

      return response;
    }

    throw RECONNECT();
  }
}
