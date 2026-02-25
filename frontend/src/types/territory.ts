// types/territory.ts

export interface TerritoryJob {
  id: string;
  user_id: string;
  zipcodes: string[];
  status: 'queued' | 'running' | 'completed' | 'failed';
  restaurant_ids: string[];
  created_at: string;
  started_at?: string;
  finished_at?: string;
  error_message?: string;
}

export interface JobLogEvent {
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  agent_id?: number;
  timestamp: string;
  restaurant_id?: string;
  status?: string;
}

export interface JobProgressEvent {
  processed: number;
  total: number;
  agent_id: number;
  timestamp: string;
}

export interface JobStatusEvent {
  status: 'running' | 'completed' | 'failed';
  zipcodes?: string[];
  restaurant_count?: number;
  error?: string;
}

export interface DiscoveryCompleteEvent {
  count?: number;
  total_discovered?: number;
  leads_to_process?: number;
  skipped_fresh?: number;
  per_zip?: Record<string, number>;
}

export type RealtimeJobEvent =
  | { event: 'log'; payload: JobLogEvent }
  | { event: 'progress'; payload: JobProgressEvent }
  | { event: 'job_status'; payload: JobStatusEvent }
  | { event: 'discovery_complete'; payload: DiscoveryCompleteEvent };
