import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

export function usePayments({ startDate, endDate, status, method } = {}) {
  return useQuery({
    queryKey: ['payments', { startDate, endDate, status, method }],
    queryFn: async () => {
      let query = supabase
        .from('payments')
        .select(`
          *,
          customer:customers(id, full_name, phone),
          reservation:reservations(id, start_at, total_price),
          customer_package:customer_packages(
            id,
            package:packages(id, name)
          )
        `)
        .order('created_at', { ascending: false });

      if (startDate) query = query.gte('paid_at', startDate);
      if (endDate) query = query.lte('paid_at', endDate);
      if (status) query = query.eq('payment_status', status);
      if (method) query = query.eq('payment_method', method);

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payment) => {
      const { data, error } = await supabase
        .from('payments')
        .insert([payment])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['customerPayments'] });
    },
  });
}

export function useUpdatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('payments')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['customerPayments'] });
    },
  });
}

export function usePaymentSummary() {
  return useQuery({
    queryKey: ['paymentSummary'],
    queryFn: async () => {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1));
      startOfWeek.setHours(0, 0, 0, 0);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const { data, error } = await supabase
        .from('payments')
        .select('amount, paid_at, payment_status')
        .eq('payment_status', 'paid');

      if (error) throw error;

      const today = data
        .filter((p) => new Date(p.paid_at) >= startOfToday)
        .reduce((sum, p) => sum + (p.amount || 0), 0);

      const week = data
        .filter((p) => new Date(p.paid_at) >= startOfWeek)
        .reduce((sum, p) => sum + (p.amount || 0), 0);

      const month = data
        .filter((p) => new Date(p.paid_at) >= startOfMonth)
        .reduce((sum, p) => sum + (p.amount || 0), 0);

      return { today, week, month };
    },
  });
}