import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase-client';

export interface LogEntry {
  message: string;
  agent_id: number;
  timestamp: string;
  status?: 'info' | 'success' | 'error';
}

export interface JobState {
  status: 'loading' | 'queued' | 'running' | 'completed' | 'failed';
  totalLeads: number;
  processedCount: number;
  logs: { [key: number]: LogEntry[] };
}

export function useJobStream(jobId: string) {
  const [state, setState] = useState<JobState>({
    status: 'loading',
    totalLeads: 0,
    processedCount: 0,
    logs: { 0: [], 1: [], 2: [], 3: [] }
  });

  useEffect(() => {
    if (!jobId) return;

            // 1. Initial Status Check

            supabase

              .from('territory_jobs')

              .select('status, restaurant_ids, total_restaurants')

              .eq('id', jobId)

              .single()

              .then(({ data, error }) => {

                if (error) {

                  console.error("[JobStream] Error fetching initial status:", error);

                }

                if (data) {

                  console.log("[JobStream] Initial status loaded:", data.status);

                  setState(prev => ({

                    ...prev,

                    status: data.status,

                    totalLeads: data.total_restaurants || 0,

                    // If completed, we can infer count from result array length

                    processedCount: data.restaurant_ids?.length || 0 

                  }));

                } else {

                  console.warn("[JobStream] No job found with ID:", jobId);

                }

              });

    

        // 2. Real-time Subscription

        const channel = supabase.channel(`job-logs:${jobId}`);

    

        channel

                    .on('broadcast', { event: 'log' }, ({ payload }) => {

                      console.log("[JobStream] Received log:", payload);

                      

                      // Normalize payload

                      const logEntry = {

                        ...payload,

                        message: payload.message || (payload.type === 'restaurant_written' ? `Saved ${payload.name}` : payload.type)

                      };

          

                      setState(prev => {

                        const agentLogs = prev.logs[payload.agent_id] || [];

                        return {

                          ...prev,

                          logs: {

                            ...prev.logs,

                            [payload.agent_id]: [...agentLogs, logEntry].slice(-50)

                          }

                        };

                      });

                    })

          .on('broadcast', { event: 'discovery_complete' }, ({ payload }) => {

            console.log("[JobStream] Discovery complete:", payload);

            setState(prev => ({ ...prev, totalLeads: payload.count }));

          })

                    .on('broadcast', { event: 'progress' }, ({ payload }) => {

                      console.log("[JobStream] Progress update:", payload);

                      setState(prev => ({ 

                        ...prev, 

                        processedCount: payload.processed,

                        totalLeads: payload.total 

                      }));

                    })

          .on('broadcast', { event: 'job_status' }, ({ payload }) => {

            console.log("[JobStream] Status update:", payload);

            setState(prev => ({ ...prev, status: payload.status }));

            

            if (payload.status === 'completed') supabase.removeChannel(channel);

          })

          .subscribe((status) => {

            console.log("[JobStream] Subscription status:", status);

          });

    return () => { supabase.removeChannel(channel); };
  }, [jobId]);

  return state;
}
