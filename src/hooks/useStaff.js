import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

export function useStaff({ isActive } = {}) {
  return useQuery({
    queryKey: ['staff', { isActive }],
    queryFn: async () => {
      let query = supabase
        .from('staff')
        .select('*')
        .order('full_name', { ascending: true });

      if (isActive !== undefined) query = query.eq('is_active', isActive);

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useStaffMember(id) {
  return useQuery({
    queryKey: ['staffMember', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
}

export function useStaffStats(id) {
  return useQuery({
    queryKey: ['staffStats', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reservations')
        .select('id, total_price, reservation_status')
        .eq('staff_id', id)
        .in('reservation_status', ['completed', 'confirmed']);
      if (error) throw error;

      const totalReservations = data.length;
      const totalRevenue = data
        .filter((r) => r.reservation_status === 'completed')
        .reduce((sum, r) => sum + (r.total_price || 0), 0);

      return { totalReservations, totalRevenue };
    },
    enabled: !!id,
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (staff) => {
      const { data, error } = await supabase
        .from('staff')
        .insert([staff])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}

export function useUpdateStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('staff')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff'] });
      queryClient.invalidateQueries({ queryKey: ['staffMember'] });
    },
  });
}