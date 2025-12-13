import { z } from 'zod';

// External backend removed; this client should use same-origin Next.js routes.
const API_BASE_URL = '';

// Types
export interface TerritoryJobFilters {
  min_confidence_score?: number;
  opened_after?: string; // YYYY-MM-DD format
}

export interface TerritoryJobRequest {
  zip_codes: string[];
  filters?: TerritoryJobFilters;
}

export interface TerritoryJob {
  id: string;
  user_id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  zip_codes: string[];
  filters: TerritoryJobFilters;
  total_restaurants: number;
  processed_restaurants: number;
  successful_contacts: number;
  failed_restaurants: string[];
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
  celery_task_id: string;
  progress_percentage: number;
}

export interface RestaurantResult {
  id: string;
  job_id: string;
  restaurant_id: string;
  restaurant_name: string;
  address: string;
  zip_code: string;
  confidence_score: number;
  success: boolean;
  entity_name: string | null;
  entity_number: string | null;
  status: string | null;
  agent_name: string | null;
  agent_address: string | null;
  processed_at: string;
  error_message: string | null;
}

// API Functions
export class TerritoryJobsAPI {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  async estimateCount(request: TerritoryJobRequest): Promise<{
    estimated_count: number;
    zip_codes: string[];
    filters: TerritoryJobFilters;
  }> {
    const response = await fetch(`${this.baseUrl}/api/territory-jobs/estimate-count`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Failed to estimate count: ${response.statusText}`);
    }

    return response.json();
  }

  async createJob(request: TerritoryJobRequest): Promise<TerritoryJob> {
    const response = await fetch(`${this.baseUrl}/api/territory-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Failed to create job');
    }

    return response.json();
  }

  async getJob(jobId: string): Promise<TerritoryJob> {
    const response = await fetch(`${this.baseUrl}/api/territory-jobs/${jobId}`);

    if (!response.ok) {
      throw new Error(`Failed to get job: ${response.statusText}`);
    }

    return response.json();
  }

  async listJobs(limit = 50, offset = 0): Promise<{
    total: number;
    limit: number;
    offset: number;
    jobs: TerritoryJob[];
  }> {
    const response = await fetch(
      `${this.baseUrl}/api/territory-jobs?limit=${limit}&offset=${offset}`
    );

    if (!response.ok) {
      throw new Error(`Failed to list jobs: ${response.statusText}`);
    }

    return response.json();
  }

  async getResults(
    jobId: string,
    options?: {
      success_only?: boolean;
      limit?: number;
      offset?: number;
    }
  ): Promise<{
    job_id: string;
    total_results: number;
    successful_results: number;
    failed_results: number;
    limit: number;
    offset: number;
    results: RestaurantResult[];
  }> {
    const params = new URLSearchParams();
    if (options?.success_only) params.append('success_only', 'true');
    if (options?.limit) params.append('limit', options.limit.toString());
    if (options?.offset) params.append('offset', options.offset.toString());

    const url = `${this.baseUrl}/api/territory-jobs/${jobId}/results${
      params.toString() ? `?${params}` : ''
    }`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Failed to get results: ${response.statusText}`);
    }

    return response.json();
  }

  async cancelJob(jobId: string): Promise<{ message: string }> {
    const response = await fetch(`${this.baseUrl}/api/territory-jobs/${jobId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(`Failed to cancel job: ${response.statusText}`);
    }

    return response.json();
  }

  // Helper: Poll for job completion
  async pollJob(
    jobId: string,
    onProgress?: (job: TerritoryJob) => void,
    intervalMs = 3000
  ): Promise<TerritoryJob> {
    return new Promise((resolve, reject) => {
      const poll = async () => {
        try {
          const job = await this.getJob(jobId);

          if (onProgress) {
            onProgress(job);
          }

          if (job.status === 'completed') {
            resolve(job);
          } else if (job.status === 'failed' || job.status === 'cancelled') {
            reject(new Error(job.error_message || `Job ${job.status}`));
          } else {
            setTimeout(poll, intervalMs);
          }
        } catch (error) {
          reject(error);
        }
      };

      poll();
    });
  }
}

// Export singleton instance
export const territoryJobsAPI = new TerritoryJobsAPI();
