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

interface UseTerritoryJobState {
  jobId: string | null;
  status: 'idle' | 'creating' | 'running' | 'completed' | 'failed';
  logs: JobLogEvent[];
  progress: { processed: number; total: number } | null;
  totalRestaurants: number | null;
  error: string | null;
  isLoading: boolean;
}

interface UseTerritoryJobReturn extends UseTerritoryJobState {
  startJob: (zipcodes: string[], userId: string, accessToken: string) => Promise<void>;
  reset: () => void;
}

export function useTerritoryJob(): UseTerritoryJobReturn {
  const [state, setState] = useState<UseTerritoryJobState>({
    jobId: null,
    status: 'idle',
    logs: [],
    progress: null,
    totalRestaurants: null,
    error: null,
    isLoading: false,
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
      setState((prev) => ({
        ...prev,
        logs: [...prev.logs.slice(-99), log], // Keep last 100 logs
      }));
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
        progress: null,
        totalRestaurants: null,
        error: null,
        isLoading: true,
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

  // Reset function
  const reset = useCallback(() => {
    cleanup();
    setState({
      jobId: null,
      status: 'idle',
      logs: [],
      progress: null,
      totalRestaurants: null,
      error: null,
      isLoading: false,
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
    reset,
  };
}
