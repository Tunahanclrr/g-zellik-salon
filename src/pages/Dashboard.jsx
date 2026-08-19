import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Wallet, Users, Package, Clock, ArrowRight } from 'lucide-react';
import { format, startOfDay, endOfDay } from 'date-fns';
import { supabase } from '../lib/supabaseClient';
import { useReservations } from '../hooks/useReservations';
import { useNotifications, useMarkNotificationRead } from '../hooks/useNotifications';
import { usePaymentSummary } from '../hooks/usePayments';
import { useAllCustomerPackages } from '../hooks/usePackages';
import { CardSkeleton, ListSkeleton } from '../components/ui/LoadingSkeleton';
import StatusBadge from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';
import { formatTime, formatCurrency, formatDateTime } from '../utils/format';

export default function Dashboard() {
  const navigate = useNavigate();
  const today = new Date();
  const todayStart = startOfDay(today).toISOString();
  const todayEnd = endOfDay(today).toISOString();

  const { data: todayReservations, isLoading: loadingReservations } = useReservations({
    startDate: todayStart,
    endDate: todayEnd,
  });

  const { data: paymentSummary, isLoading: loadingPayments } = usePaymentSummary();
  const { data: notifications = [] } = useNotifications(5);
  const { data: expiringPackages = [] } = useAllCustomerPackages({ expiringSoon: true });
  const markRead = useMarkNotificationRead();

  function handleNotificationClick(notif) {
    if (!notif.is_read) {
      markRead.mutate(notif.id);
    }
    if (notif.reservation_id) {
      navigate(`/reservations?highlight=${notif.reservation_id}`);
    }
  }

  // Active customers count
  const { data: customerCount } = useQuery({
    queryKey: ['customerCount'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('customers')
        .select('id', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const stats = [
    {
      label: 'Bugünkü Randevular',
      value: todayReservations?.length || 0,
      icon: CalendarDays,
      color: 'bg-pink-100 text-pink-600',
    },
    {
      label: 'Bu Hafta Ciro',
      value: formatCurrency(paymentSummary?.week),
      icon: Wallet,
      color: 'bg-green-100 text-green-600',
    },
    {
      label: 'Aktif Müşteri',
      value: customerCount || 0,
      icon: Users,
      color: 'bg-blue-100 text-blue-600',
    },
    {
      label: 'Süresi Yaklaşan Paket',
      value: expiringPackages.length,
      icon: Package,
      color: 'bg-amber-100 text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          {format(today, 'dd MMMM yyyy, EEEE')}
        </p>
      </div>

      {/* Stats */}
      {loadingPayments ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.label}</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.color}`}>
                  <stat.icon className="w-6 h-6" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's reservations */}
        <div className="bg-white rounded-xl shadow-sm">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900">Bugünün Randevuları</h2>
            <Link
              to="/reservations"
              className="flex items-center gap-1 text-sm text-pink-600 hover:text-pink-700"
            >
              Tümünü Gör
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="p-4">
            {loadingReservations ? (
              <ListSkeleton count={4} />
            ) : todayReservations?.length === 0 ? (
              <EmptyState message="Bugün için randevu bulunmuyor." icon={CalendarDays} />
            ) : (
              <div className="space-y-2">
                {todayReservations?.map((res) => (
                  <Link
                    key={res.id}
                    to={`/reservations?highlight=${res.id}`}
                    className="flex items-center gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex-shrink-0 w-16 text-center">
                      <p className="text-sm font-semibold text-gray-900">{formatTime(res.start_at)}</p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {res.customer?.full_name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {res.staff?.full_name} • {res.reservation_services?.map(s => s.service?.name).join(', ') || 'Hizmet yok'}
                      </p>
                    </div>
                    <StatusBadge status={res.reservation_status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent notifications */}
        <div className="bg-white rounded-xl shadow-sm">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900">Son Bildirimler</h2>
            <span className="text-xs text-gray-500">{notifications.length} kayıt</span>
          </div>
          <div className="p-4">
            {notifications.length === 0 ? (
              <EmptyState message="Henüz bildirim yok." />
            ) : (
              <div className="space-y-2">
                {notifications.slice(0, 5).map((notif) => (
                  <button
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      !notif.is_read ? 'bg-pink-50/50 hover:bg-pink-100/50' : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900">
                        {notif.customer_name || 'Müşteri'}
                      </p>
                      <span className="text-xs text-gray-400">{formatDateTime(notif.created_at)}</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">{notif.message}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expiring packages */}
      {expiringPackages.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              Süresi Yaklaşan Paketler
            </h2>
            <Link
              to="/packages"
              className="flex items-center gap-1 text-sm text-pink-600 hover:text-pink-700"
            >
              Paketlere Git
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {expiringPackages.slice(0, 6).map((pkg) => (
                <div key={pkg.id} className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                  <p className="text-sm font-medium text-gray-900">{pkg.customer_name}</p>
                  <p className="text-xs text-gray-600 mt-1">{pkg.package_name}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-amber-700">
                      {pkg.sessions_remaining} seans kaldı
                    </span>
                    <span className="text-xs text-amber-700 font-medium">
                      {formatDateTime(pkg.expires_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}