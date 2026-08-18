import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

export function useSalonSettings() {
  return useQuery({
    queryKey: ['salonSettings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('salon_settings')
        .select('*')
        .limit(1)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateSalonSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings) => {
      const { data, error } = await supabase
        .from('salon_settings')
        .update(settings)
        .eq('id', settings.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['salonSettings'] });
    },
  });
}