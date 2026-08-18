import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

const RESERVATION_SELECT = `
  *,
  customer:customers(id, full_name, phone),
  staff:staff(id, full_name, title),
  reservation_services(
    id, price, duration_minutes,
    service:services(id, name, duration_minutes, price)
  )
`;

export function useReservations({ startDate, endDate, staffId, status } = {}) {
  return useQuery({
    queryKey: ['reservations', { startDate, endDate, staffId, status }],
    queryFn: async () => {
      let query = supabase
        .from('reservations')
        .select(RESERVATION_SELECT)
        .order('start_at', { ascending: true });

      if (startDate) query = query.gte('start_at', startDate);
      if (endDate) query = query.lte('start_at', endDate);
      if (staffId) query = query.eq('staff_id', staffId);
      if (status) query = query.eq('reservation_status', status);

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useReservation(id) {
  return useQuery({
    queryKey: ['reservation', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reservations')
        .select(RESERVATION_SELECT)
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
}

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ reservation, services, packageSession }) => {
      // 1. Create reservation
      const { data: reservationData, error: reservationError } = await supabase
        .from('reservations')
        .insert([reservation])
        .select()
        .single();
      if (reservationError) throw reservationError;

      // 2. Add services
      if (services && services.length > 0) {
        const serviceRows = services.map((s) => ({
          reservation_id: reservationData.id,
          service_id: s.service_id,
          price: s.price,
          duration_minutes: s.duration_minutes,
        }));
        const { error: servicesError } = await supabase
          .from('reservation_services')
          .insert(serviceRows);
        if (servicesError) throw servicesError;
      }

      // 3. If using package session, insert into package_sessions
      if (packageSession && packageSession.customer_package_id) {
        const { error: pkgError } = await supabase
          .from('package_sessions')
          .insert([{
            customer_package_id: packageSession.customer_package_id,
            reservation_id: reservationData.id,
            staff_id: reservation.staff_id,
            notes: packageSession.notes || null,
          }]);
        if (pkgError) throw pkgError;
      }

      return reservationData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
      queryClient.invalidateQueries({ queryKey: ['customerPackages'] });
    },
  });
}

export function useUpdateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('reservations')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
      queryClient.invalidateQueries({ queryKey: ['reservation'] });
    },
  });
}

export function useDeleteReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase
        .from('reservations')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
  });
}

export function useStaffAvailability({ staffId, date }) {
  return useQuery({
    queryKey: ['staffAvailability', staffId, date],
    queryFn: async () => {
      if (!staffId || !date) return [];
      const startOfDay = `${date}T00:00:00+03:00`;
      const endOfDay = `${date}T23:59:59+03:00`;
      const { data, error } = await supabase
        .from('reservations')
        .select('id, start_at, end_at, reservation_status')
        .eq('staff_id', staffId)
        .gte('start_at', startOfDay)
        .lte('start_at', endOfDay)
        .in('reservation_status', ['pending', 'confirmed']);
      if (error) throw error;
      return data;
    },
    enabled: !!staffId && !!date,
  });
}