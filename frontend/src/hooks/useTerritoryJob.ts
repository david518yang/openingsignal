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
    agentLogs: { 0: [], 1: [], 2: [], 3: [], 4: [] },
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
        error: 'Failed to connect to real-time updates',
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
      }));
    });

    // Subscribe to job status events
    channel.on('broadcast', { event: 'job_status' }, ({ payload }) => {
      const statusEvent = payload as JobStatusEvent;

      setState((prev) => ({
        ...prev,
        status: statusEvent.status,
        totalRestaurants: statusEvent.restaurant_count ?? prev.totalRestaurants,
        error: statusEvent.error ?? prev.error,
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
      setState((prev) => ({
        ...prev,
        progress: { processed: 0, total: discovery.count },
        totalRestaurants: discovery.count,
      }));
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log(`[TerritoryJob] Subscribed to job updates: ${jobId}`);
      } else if (status === 'CHANNEL_ERROR') {
        console.error('[TerritoryJob] Error subscribing to job updates');
        setState((prev) => ({
          ...prev,
          error: 'Failed to connect to real-time updates',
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
        agentLogs: { 0: [], 1: [], 2: [], 3: [], 4: [] },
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
      isLoading: true,
    }));

    // Fetch current job state from database
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        // Fetch job details
        const { data: job, error: jobError } = await supabase
          .from('territory_jobs')
          .select('status, total_restaurants, processed_count, error, created_at')
          .eq('id', jobId)
          .maybeSingle();

        if (jobError) {
          console.warn('Failed to fetch job:', jobError);
        }

        // Fetch recent restaurants for this job
        const { data: restaurants } = await supabase
          .from('restaurants')
          .select('restaurant_name, dba_name, llc_name, created_at')
          .eq('job_id', jobId)
          .order('created_at', { ascending: false })
          .limit(20);

        if (job) {
          const jobStatus = (job.status || 'running') as 'running' | 'completed' | 'failed';

          // Build recent restaurants list from database
          const recentRestaurants: RecentRestaurant[] = (restaurants || []).map((r: any) => ({
            name: r.restaurant_name || r.dba_name || r.llc_name || 'Unknown',
            timestamp: r.created_at,
            status: 'found' as const,
          })).reverse();

          setState((prev) => ({
            ...prev,
            status: jobStatus,
            progress: job.total_restaurants ? {
              processed: job.processed_count || 0,
              total: job.total_restaurants,
            } : prev.progress,
            totalRestaurants: job.total_restaurants ?? prev.totalRestaurants,
            error: job.error ?? prev.error,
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
            isLoading: true,
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch job state:', err);
        // Still try to subscribe even if fetch failed
        setState((prev) => ({
          ...prev,
          status: 'running',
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
      agentLogs: { 0: [], 1: [], 2: [], 3: [], 4: [] },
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
