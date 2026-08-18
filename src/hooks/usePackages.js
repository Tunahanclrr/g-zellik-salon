import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

export function usePackages({ includeInactive = false } = {}) {
  return useQuery({
    queryKey: ['packages', { includeInactive }],
    queryFn: async () => {
      let query = supabase
        .from('packages')
        .select('*, service:services(id, name, price)')
        .order('name', { ascending: true });

      if (!includeInactive) query = query.eq('is_active', true);

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useCreatePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pkg) => {
      const { data, error } = await supabase
        .from('packages')
        .insert([pkg])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
  });
}

export function useUpdatePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('packages')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
  });
}

export function useAllCustomerPackages({ expiringSoon = false } = {}) {
  return useQuery({
    queryKey: ['allCustomerPackages', { expiringSoon }],
    queryFn: async () => {
      let query = supabase
        .from('customer_package_summary')
        .select('*')
        .order('expires_at', { ascending: true });

      if (expiringSoon) {
        const sevenDaysFromNow = new Date();
        sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
        query = query.lte('expires_at', sevenDaysFromNow.toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;

      // Normalize so both `id` and `customer_package_id` always point to the
      // customer_packages.id. The view may expose either column name.
      return (data || []).map((pkg) => ({
        ...pkg,
        id: pkg.id ?? pkg.customer_package_id,
        customer_package_id: pkg.customer_package_id ?? pkg.id,
      }));
    },
  });
}

export function useSellPackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ customerId, packageId, payment }) => {
      // 0. Fetch package to compute expires_at from validity_days
      const { data: pkgTemplate, error: templateError } = await supabase
        .from('packages')
        .select('id, validity_days')
        .eq('id', packageId)
        .single();
      if (templateError) throw templateError;

      const expiresAt = pkgTemplate?.validity_days
        ? new Date(Date.now() + pkgTemplate.validity_days * 24 * 60 * 60 * 1000).toISOString()
        : null;

      // 1. Create customer_packages record
      const { data: customerPackage, error: pkgError } = await supabase
        .from('customer_packages')
        .insert([{
          customer_id: customerId,
          package_id: packageId,
          expires_at: expiresAt,
        }])
        .select()
        .single();
      if (pkgError) throw pkgError;

      // 2. Create payment if provided
      if (payment) {
        const { error: paymentError } = await supabase
          .from('payments')
          .insert([{
            customer_id: customerId,
            customer_package_id: customerPackage.id,
            amount: payment.amount,
            payment_method: payment.payment_method,
            payment_status: payment.payment_status || 'paid',
            paid_at: payment.paid_at || new Date().toISOString(),
            notes: payment.notes || null,
          }]);
        if (paymentError) throw paymentError;
      }

      return customerPackage;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customerPackages'] });
      queryClient.invalidateQueries({ queryKey: ['allCustomerPackages'] });
      queryClient.invalidateQueries({ queryKey: ['customerPayments'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

export function useUsePackageSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ customerPackageId, staffId, reservationId, notes }) => {
      const { data, error } = await supabase
        .from('package_sessions')
        .insert([{
          customer_package_id: customerPackageId,
          staff_id: staffId || null,
          reservation_id: reservationId || null,
          notes: notes || null,
        }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customerPackages'] });
      queryClient.invalidateQueries({ queryKey: ['allCustomerPackages'] });
    },
  });
}