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

export const territoryService = {
  /**
   * Create a new territory research job
   * Uses Next.js API route which validates auth/tier and proxies to Modal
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
    try {
      const response = await fetch('/api/territory-jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          zipcodes,
          user_id: userId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.error || `HTTP ${response.status}: ${response.statusText}`
        );
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      return { job_id: data.job_id };
    } catch (error) {
      console.error('Failed to create territory job:', error);
      return {
        job_id: '',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};
