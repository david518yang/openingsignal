// hooks/useTerritoryJob.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase-client';
import { territoryService } from '@/services/territoryService';
import {
  JobLogEvent,
  JobProgressEvent,
  JobStatusEvent,
  DiscoveryCompleteEvent,
} from '@/types/territory';

const REALTIME_CONNECTION_ERROR = 'Failed to connect to real-time updates';

function clearTransientRealtimeError(error: string | null): string | null {
  return error === REALTIME_CONNECTION_ERROR ? null : error;
}

interface AgentLogEntry {
  message: string;
  timestamp: string;
  status?: 'info' | 'success' | 'warning' | 'error';
}

interface RecentRestaurant {
  name: string;
  timestamp: string;
  status?: 'researching' | 'found';
}

interface RestaurantRow {
  restaurant_name?: string | null;
  dba_name?: string | null;
  llc_name?: string | null;
  created_at: string;
}

interface UseTerritoryJobState {
  jobId: string | null;
  status: 'idle' | 'creating' | 'running' | 'completed' | 'failed';
  logs: JobLogEvent[];
  agentLogs: Record<number, AgentLogEntry[]>;
  recentRestaurants: RecentRestaurant[];
  activeAgents: Set<number>;
  progress: { processed: number; total: number } | null;
  totalRestaurants: number | null;
  error: string | null;
  isLoading: boolean;
  startedAt: string | null; // ISO timestamp of when job started
}

interface UseTerritoryJobReturn extends UseTerritoryJobState {
  startJob: (zipcodes: string[], userId: string, accessToken: string) => Promise<void>;
  subscribeToJob: (jobId: string) => void;
  reset: () => void;
}

export function useTerritoryJob(): UseTerritoryJobReturn {
  const [state, setState] = useState<UseTerritoryJobState>({
    jobId: null,
    status: 'idle',
    logs: [],
    agentLogs: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, []])),
    recentRestaurants: [],
    activeAgents: new Set<number>(),
    progress: null,
    totalRestaurants: null,
    error: null,
    isLoading: false,
    startedAt: null,
  });

  const channelRef = useRef<RealtimeChannel | null>(null);

  // Cleanup function
  const cleanup = useCallback(() => {
    if (channelRef.current) {
      const supabase = getSupabaseClient();

      if (supabase) {
        supabase.removeChannel(channelRef.current);
      }

      channelRef.current = null;
    }
  }, []);

  // Setup real-time subscription
  const subscribeToJobUpdates = useCallback((jobId: string) => {
    // Clean up existing subscription
    cleanup();

    const supabase = getSupabaseClient();

    if (!supabase) {
      console.error('Supabase client not available');
      setState((prev) => ({
        ...prev,
        error: REALTIME_CONNECTION_ERROR,
      }));

      return;
    }

    const channel = supabase.channel(`job-logs:${jobId}`, {
      config: {
        broadcast: { self: false },
      },
    });

    // Subscribe to log events
    channel.on('broadcast', { event: 'log' }, ({ payload }) => {
      console.log('[TerritoryJob] Received log:', payload);
      const log = payload as JobLogEvent;
      const agentId = log.agent_id ?? 0;

      setState((prev) => {
        // Update flat logs array
        const newLogs = [...prev.logs.slice(-99), log];

        // Update per-agent logs
        const agentLogs = { ...prev.agentLogs };
        const currentAgentLogs = agentLogs[agentId] || [];
        agentLogs[agentId] = [...currentAgentLogs.slice(-49), {
          message: log.message,
          timestamp: log.timestamp,
          status: log.type,
        }];

        // Update active agents (mark agent as active when it logs)
        const activeAgents = new Set(prev.activeAgents);
        activeAgents.add(agentId);

        // Track recent restaurants (look for restaurant-related logs)
        let recentRestaurants = prev.recentRestaurants;

        if (log.message) {
          // Check for researching (in progress)
          const researchingMatch = log.message.match(/Researching[:\s]+(.+)/i);

          if (researchingMatch && researchingMatch[1]) {
            const restaurantName = researchingMatch[1].trim();
            recentRestaurants = [...prev.recentRestaurants, {
              name: restaurantName,
              timestamp: log.timestamp,
              status: 'researching' as const,
            }].slice(-20);
          }

          // Check for saved/found (complete)
          const savedMatch = log.message.match(/(?:Saved|Found|Processing)[:\s]+(.+)/i);

          if (savedMatch && savedMatch[1] && !researchingMatch) {
            const restaurantName = savedMatch[1].trim();
            // Update existing researching entry to found, or add new
            const existingIdx = recentRestaurants.findIndex(r => r.name === restaurantName && r.status === 'researching');

            if (existingIdx >= 0) {
              recentRestaurants = [...recentRestaurants];
              recentRestaurants[existingIdx] = {
                ...recentRestaurants[existingIdx],
                status: 'found' as const,
              };
            } else {
              recentRestaurants = [...prev.recentRestaurants, {
                name: restaurantName,
                timestamp: log.timestamp,
                status: 'found' as const,
              }].slice(-20);
            }
          }
        }

        return {
          ...prev,
          logs: newLogs,
          agentLogs,
          activeAgents,
          recentRestaurants,
          error: clearTransientRealtimeError(prev.error),
        };
      });
    });

    // Subscribe to progress events
    channel.on('broadcast', { event: 'progress' }, ({ payload }) => {
      const progress = payload as JobProgressEvent;
      setState((prev) => ({
        ...prev,
        progress: {
          processed: progress.processed,
          total: progress.total,
        },
        error: clearTransientRealtimeError(prev.error),
      }));
    });

    // Subscribe to job status events
    channel.on('broadcast', { event: 'job_status' }, ({ payload }) => {
      const statusEvent = payload as JobStatusEvent;

      setState((prev) => ({
        ...prev,
        status: statusEvent.status,
        totalRestaurants: statusEvent.restaurant_count ?? prev.totalRestaurants,
        error: statusEvent.error ?? clearTransientRealtimeError(prev.error),
        isLoading: statusEvent.status === 'running',
      }));

      // Cleanup on completion or failure
      if (statusEvent.status === 'completed' || statusEvent.status === 'failed') {
        setTimeout(cleanup, 1000); // Small delay to ensure final messages arrive
      }
    });

    // Subscribe to discovery complete events
    channel.on('broadcast', { event: 'discovery_complete' }, ({ payload }) => {
      const discovery = payload as DiscoveryCompleteEvent;

      const totalDiscovered =
        typeof discovery.total_discovered === 'number'
          ? discovery.total_discovered
          : typeof discovery.count === 'number'
          ? discovery.count
          : 0;

      const leadsToProcess =
        typeof discovery.leads_to_process === 'number'
          ? discovery.leads_to_process
          : typeof discovery.count === 'number'
          ? discovery.count
          : totalDiscovered;

      setState((prev) => ({
        ...prev,
        progress: {
          processed: prev.progress?.processed ?? 0,
          total: leadsToProcess,
        },
        totalRestaurants: totalDiscovered || prev.totalRestaurants,
        error: clearTransientRealtimeError(prev.error),
      }));
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log(`[TerritoryJob] Subscribed to job updates: ${jobId}`);
        setState((prev) => ({
          ...prev,
          error: clearTransientRealtimeError(prev.error),
        }));
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        console.warn('[TerritoryJob] Realtime channel not ready:', status);
        setState((prev) => ({
          // Avoid surfacing transient reconnect blips as hard errors once we have active data.
          ...prev,
          error:
            prev.logs.length === 0 &&
            (prev.progress?.processed ?? 0) === 0 &&
            prev.recentRestaurants.length === 0
              ? prev.error ?? REALTIME_CONNECTION_ERROR
              : clearTransientRealtimeError(prev.error),
        }));
      }
    });

    channelRef.current = channel;
  }, [cleanup]);

  // Start a new job
  const startJob = useCallback(
    async (zipcodes: string[], userId: string, accessToken: string) => {
      // Validate inputs
      if (!zipcodes || zipcodes.length === 0) {
        setState((prev) => ({
          ...prev,
          error: 'Please provide at least one zip code',
        }));

        return;
      }

      if (!userId) {
        setState((prev) => ({
          ...prev,
          error: 'User authentication required',
        }));

        return;
      }

      if (!accessToken) {
        setState((prev) => ({
          ...prev,
          error: 'Access token required',
        }));

        return;
      }

      // Reset state and start creating job
      setState({
        jobId: null,
        status: 'creating',
        logs: [],
        agentLogs: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, []])),
        recentRestaurants: [],
        activeAgents: new Set<number>(),
        progress: null,
        totalRestaurants: null,
        error: null,
        isLoading: true,
        startedAt: new Date().toISOString(),
      });

      try {
        // Create job via API (validates pro tier server-side)
        const result = await territoryService.createJob(zipcodes, userId, accessToken);

        if (result.error || !result.job_id) {
          throw new Error(result.error || 'Failed to create job');
        }

        // Update state with job ID
        setState((prev) => ({
          ...prev,
          jobId: result.job_id,
          status: 'running',
        }));

        // Subscribe to real-time updates
        subscribeToJobUpdates(result.job_id);
      } catch (error) {
        console.error('Error starting job:', error);
        setState((prev) => ({
          ...prev,
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
          isLoading: false,
        }));
      }
    },
    [subscribeToJobUpdates]
  );

  // Subscribe to an existing job (for job page)
  const subscribeToJob = useCallback(async (jobId: string) => {
    if (!jobId) return;

    // Set initial loading state
    setState((prev) => ({
      ...prev,
      jobId,
      status: 'creating',
      error: null,
      isLoading: true,
    }));

    // Fetch current job state from database
    const supabase = getSupabaseClient();

    if (supabase) {
      try {
        // Fetch job details using select('*') to avoid column-name mismatches
        const { data: job, error: jobError } = await supabase
          .from('territory_jobs')
          .select('*')
          .eq('id', jobId)
          .maybeSingle();

        if (jobError) {
          // Table doesn't exist or other DB error — skip DB fetch, just subscribe to realtime
          console.warn('Failed to fetch job (table may not exist):', jobError.message);
          setState((prev) => ({
            ...prev,
            status: 'running',
            error: clearTransientRealtimeError(prev.error),
            isLoading: true,
          }));
          subscribeToJobUpdates(jobId);

          return;
        }

        // Fetch recent restaurants for this job (job_id column may not exist)
        const { data: restaurants } = await supabase
          .from('restaurants_prod')
          .select('restaurant_name, dba_name, llc_name, created_at')
          .eq('job_id', jobId)
          .eq('display_eligible', true)
          .order('created_at', { ascending: false })
          .limit(20)
          .then(res => {
            // Silently ignore if job_id column doesn't exist
            if (res.error) return { data: null, error: res.error };

            return res;
          });

        if (job) {
          const jobStatus = (job.status || 'running') as 'running' | 'completed' | 'failed';

          // Flexible column name lookup (schema may vary)
          const totalCount =
            job.total_restaurants ?? job.restaurant_count ?? job.total ?? 0;

          const processedCount =
            (Array.isArray(job.restaurant_ids) ? job.restaurant_ids.length : null) ??
            job.processed_count ?? job.processed_restaurants ?? 0;

          // Build recent restaurants list from database
          const recentRestaurants: RecentRestaurant[] = ((restaurants || []) as RestaurantRow[]).map((r) => ({
            name: r.restaurant_name || r.dba_name || r.llc_name || 'Unknown',
            timestamp: r.created_at,
            status: 'found' as const,
          })).reverse();

          setState((prev) => ({
            ...prev,
            status: jobStatus,
            progress: totalCount ? {
              processed: processedCount,
              total: totalCount,
            } : prev.progress,
            totalRestaurants: totalCount || prev.totalRestaurants,
            error: job.error ?? clearTransientRealtimeError(prev.error),
            isLoading: jobStatus === 'running',
            startedAt: job.created_at ?? null,
            recentRestaurants,
          }));

          // If job is already completed or failed, no need to subscribe to realtime
          if (jobStatus === 'completed' || jobStatus === 'failed') {
            return;
          }
        } else {
          // Job not found in DB but we have an ID — still try to subscribe
          // (job may not have been written yet)
          setState((prev) => ({
            ...prev,
            status: 'running',
            error: clearTransientRealtimeError(prev.error),
            isLoading: true,
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch job state:', err);
        // Still try to subscribe even if fetch failed
        setState((prev) => ({
          ...prev,
          status: 'running',
          error: clearTransientRealtimeError(prev.error),
          isLoading: true,
        }));
      }
    }

    // Subscribe to real-time updates
    subscribeToJobUpdates(jobId);
  }, [subscribeToJobUpdates]);

  // Reset function
  const reset = useCallback(() => {
    cleanup();
    setState({
      jobId: null,
      status: 'idle',
      logs: [],
      agentLogs: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, []])),
      recentRestaurants: [],
      activeAgents: new Set<number>(),
      progress: null,
      totalRestaurants: null,
      error: null,
      isLoading: false,
      startedAt: null,
    });
  }, [cleanup]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return {
    ...state,
    startJob,
    subscribeToJob,
    reset,
  };
}
