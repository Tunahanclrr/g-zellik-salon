import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

export function useCustomers({ search, page = 1, pageSize = 20 } = {}) {
  return useQuery({
    queryKey: ['customers', { search, page, pageSize }],
    queryFn: async () => {
      let query = supabase
        .from('customers')
        .select('*', { count: 'exact' })
        .order('full_name', { ascending: true })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (search) {
        query = query.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`);
      }

      const { data, error, count } = await query;
      if (error) throw error;
      return { data, count };
    },
  });
}

export function useCustomer(id) {
  return useQuery({
    queryKey: ['customer', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
}

export function useCustomerReservations(customerId) {
  return useQuery({
    queryKey: ['customerReservations', customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reservations')
        .select(`
          *,
          staff:staff(id, full_name, title),
          reservation_services(
            id, price, duration_minutes,
            service:services(id, name)
          )
        `)
        .eq('customer_id', customerId)
        .order('start_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!customerId,
  });
}

export function useCustomerPackages(customerId) {
  return useQuery({
    queryKey: ['customerPackages', customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_package_summary')
        .select('*')
        .eq('customer_id', customerId)
        .order('expires_at', { ascending: true });
      if (error) throw error;

      // Normalize so both `id` and `customer_package_id` always point to the
      // customer_packages.id. The view may expose either column name.
      return (data || []).map((pkg) => ({
        ...pkg,
        id: pkg.id ?? pkg.customer_package_id,
        customer_package_id: pkg.customer_package_id ?? pkg.id,
      }));
    },
    enabled: !!customerId,
  });
}

export function useCustomerPayments(customerId) {
  return useQuery({
    queryKey: ['customerPayments', customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!customerId,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (customer) => {
      const { data, error } = await supabase
        .from('customers')
        .insert([customer])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('customers')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer'] });
    },
  });
}

export function useSearchCustomers() {
  return useMutation({
    mutationFn: async (searchTerm) => {
      if (!searchTerm || searchTerm.trim().length < 2) return [];
      const { data, error } = await supabase
        .from('customers')
        .select('id, full_name, phone')
        .or(`full_name.ilike.%${searchTerm}%,phone.ilike.%${searchTerm}%`)
        .limit(10);
      if (error) throw error;
      return data;
    },
  });
}