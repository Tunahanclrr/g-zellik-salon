import { useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

let realtimeCounter = 0;
function getUniqueChannelName(prefix) {
  realtimeCounter += 1;
  return `${prefix}-${Date.now()}-${realtimeCounter}`;
}

const COMPLAINT_SELECT = `
  *,
  customer:customers(id, full_name, phone),
  staff:staff(id, full_name, title),
  service:services(id, name)
`;

export function useComplaints({ status, severity, category, search, dateFrom } = {}) {
  return useQuery({
    queryKey: ['complaints', { status, severity, category, search, dateFrom }],
    refetchOnMount: 'always',
    refetchInterval: 10000,
    queryFn: async () => {
      let query = supabase
        .from('complaints')
        .select(COMPLAINT_SELECT)
        .order('created_at', { ascending: false });

      if (status) query = query.eq('status', status);
      if (severity) query = query.eq('severity', severity);
      if (category) query = query.eq('category', category);
      if (dateFrom) query = query.gte('created_at', dateFrom);
      if (search) {
        query = query.or(
          `full_name.ilike.%${search}%,phone.ilike.%${search}%`,
          { foreignTable: 'customer' }
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useComplaintSummary() {
  return useQuery({
    queryKey: ['complaintSummary'],
    queryFn: async () => {
      const { data, error } = await supabase.from('complaints').select('status');
      if (error) throw error;

      const total = data.length;
      const pending = data.filter((c) => c.status === 'pending').length;
      const reviewing = data.filter((c) => c.status === 'reviewing').length;
      const resolved = data.filter((c) => c.status === 'resolved').length;

      return { total, pending, reviewing, resolved };
    },
  });
}

export function useUpdateComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('complaints')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['complaintSummary'] });
    },
  });
}

export function useComplaintsRealtime(onNewComplaint) {
  const queryClient = useQueryClient();
  const channelRef = useRef(null);
  const callbackRef = useRef(onNewComplaint);

  useEffect(() => {
    callbackRef.current = onNewComplaint;
    let channel = null;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channelName = getUniqueChannelName('complaints-realtime');

    channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'complaints' },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: ['complaints'] });
          queryClient.invalidateQueries({ queryKey: ['complaintSummary'] });
          callbackRef.current?.(payload.new);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'complaints' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['complaints'] });
          queryClient.invalidateQueries({ queryKey: ['complaintSummary'] });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'complaints' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['complaints'] });
          queryClient.invalidateQueries({ queryKey: ['complaintSummary'] });
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (channel) {
        supabase.removeChannel(channel);
        channel = null;
      }
    };
  }, [queryClient]);
}

export function useRetellCall(callId) {
  return useQuery({
    queryKey: ['retellCall', callId],
    queryFn: async () => {
      if (!callId) return null;
      const { data, error } = await supabase.functions.invoke('get-retell-call', {
        body: { call_id: callId },
      });
      if (error) throw error;
      return data;
    },
    enabled: !!callId,
  });
}

export function useCreateComplaint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (complaint) => {
      const { data, error } = await supabase.from('complaints').insert(complaint).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['complaintSummary'] });
    },
  });
}
