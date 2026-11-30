// services/territoryService.ts

export interface CreateJobRequest {
  zipcodes: string[];
  user_id: string;
}

export interface CreateJobResponse {
  job_id: string;
  error?: string;
  details?: string;
}

export interface DiscoverJobResponse {
  job_id: string;
  error?: string;
  details?: string;
}

export interface StartJobOptions {
  jobId?: string | null;
  zipcodes?: string[];
  userId: string;
  accessToken: string;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

export interface ZipRestaurantCountResponse {
  zip: string;
  count: number;
}

async function parseJsonSafe(response: Response) {
  const text = await response.text();

  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export const territoryService = {
  async discoverJob(
    zipcodes: string[],
    userId: string,
    accessToken: string,
    signal?: AbortSignal
  ): Promise<DiscoverJobResponse> {
    try {
      const response = await fetch("/api/territory-jobs/discover", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          zipcodes,
          user_id: userId,
        }),
        signal,
      });

      const data = await parseJsonSafe(response);

      if (!response.ok) {
        throw new Error(
          data?.error || `HTTP ${response.status}: ${response.statusText}`
        );
      }

      if (data.error) {
        throw new Error(data.error);
      }

      return { job_id: data.job_id };
    } catch (error) {
      console.error("Failed to pre-discover territory job:", error);

      return {
        job_id: "",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  },

  async startJob({
    jobId,
    zipcodes = [],
    userId,
    accessToken,
    forceRefresh = false,
    signal,
  }: StartJobOptions): Promise<CreateJobResponse> {
    try {
      const body = jobId
        ? {
            job_id: jobId,
            force_refresh: forceRefresh,
          }
        : {
            zipcodes,
            user_id: userId,
            force_refresh: forceRefresh,
          };

      const response = await fetch("/api/territory-jobs/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(body),
        signal,
      });

      const data = await parseJsonSafe(response);

      if (!response.ok) {
        throw new Error(
          data?.error || `HTTP ${response.status}: ${response.statusText}`
        );
      }

      if (data.error) {
        throw new Error(data.error);
      }

      return { job_id: data.job_id };
    } catch (error) {
      console.error("Failed to start territory job:", error);

      return {
        job_id: "",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  },

  async getZipRestaurantCount(
    zip: string,
    accessToken: string,
    signal?: AbortSignal
  ): Promise<ZipRestaurantCountResponse> {
    const response = await fetch(
      `/api/territory-jobs/zip-count?zip=${encodeURIComponent(zip)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        signal,
      }
    );

    const data = await parseJsonSafe(response);

    if (!response.ok) {
      throw new Error(data?.error || `Failed to fetch count for ${zip}`);
    }

    return {
      zip: String(data?.zip || zip),
      count:
        typeof data?.count === "number" && Number.isFinite(data.count)
          ? data.count
          : 0,
    };
  },

  /**
   * Create a new territory research job
   * Backward-compatible wrapper for startJob without a pre-discovery job ID.
   * @param zipcodes - Array of zip codes to research (e.g., ["90012", "90013"])
   * @param userId - User UUID from authentication
   * @param accessToken - User's access token for auth validation
   * @returns Job ID or error
   */
  async createJob(
    zipcodes: string[],
    userId: string,
    accessToken: string
  ): Promise<CreateJobResponse> {
    return this.startJob({
      zipcodes,
      userId,
      accessToken,
    });
  },
};
