import { useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

// Module-level counter to guarantee unique channel names across all hook instances
// and across every effect re-run. This is critical because:
// 1. Multiple components (NotificationBell, Dashboard, Notifications page) may
//    mount at the same millisecond → Date.now() would collide.
// 2. React StrictMode re-runs effects (mount → cleanup → mount) and
//    supabase.removeChannel() is async, so the old channel may still exist
//    in the client's internal channel list with the same name.
let realtimeCounter = 0;

function getUniqueChannelName(prefix) {
  realtimeCounter += 1;
  return `${prefix}-${Date.now()}-${realtimeCounter}`;
}

export function useNotifications(limit = 50) {
  const queryClient = useQueryClient();
  const channelRef = useRef(null);

  const query = useQuery({
    queryKey: ['notifications', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  });

  // Realtime subscription for live updates
  useEffect(() => {
    let channel = null;
    let active = true;

    // Clean up any existing channel immediately (fire-and-forget async removal)
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    // Use a brand-new unique channel name on every effect run.
    // This avoids the race condition where removeChannel() is still pending
    // and supabase.channel(sameName) returns the old subscribed channel.
    const channelName = getUniqueChannelName('notifications-realtime-list');

    channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          queryClient.invalidateQueries({ queryKey: ['unreadNotifications'] });
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      active = false;
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      // Also remove local variable in case cleanup runs after re-setup
      if (channel) {
        supabase.removeChannel(channel);
        channel = null;
      }
    };
  }, [queryClient, limit]);

  return query;
}

export function useUnreadCount() {
  const queryClient = useQueryClient();
  const channelRef = useRef(null);

  const query = useQuery({
    queryKey: ['unreadNotifications'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('is_read', false);
      if (error) throw error;
      return count || 0;
    },
    refetchInterval: 30000, // Refresh every 30s as fallback
  });

  // Realtime subscription for unread count
  useEffect(() => {
    let channel = null;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    const channelName = getUniqueChannelName('unread-notifications-realtime');

    channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['unreadNotifications'] });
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

  return query;
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotifications'] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('is_read', false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotifications'] });
    },
  });
}