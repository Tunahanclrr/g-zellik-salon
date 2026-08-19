import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CalendarDays, List, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addDays, startOfWeek, endOfWeek, startOfDay, endOfDay } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useReservation, useReservations } from '../hooks/useReservations';
import { useStaff } from '../hooks/useStaff';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import StatusBadge from '../components/ui/StatusBadge';
import NewReservationModal from '../components/NewReservationModal';
import ReservationDetailModal from '../components/ReservationDetailModal';
import { Select, Button } from '../components/ui/FormInputs';
import { formatTime, formatCurrency } from '../utils/format';

export default function Reservations() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState('list'); // 'list' | 'calendar'
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [staffFilter, setStaffFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const highlightId = searchParams.get('highlight');

  const { data: staffList = [] } = useStaff({ isActive: true });

  // Date range for queries
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 });
  const dayStart = startOfDay(selectedDate);
  const dayEnd = endOfDay(selectedDate);

  const { data: reservations = [], isLoading } = useReservations({
    startDate: view === 'calendar' ? weekStart.toISOString() : dayStart.toISOString(),
    endDate: view === 'calendar' ? weekEnd.toISOString() : dayEnd.toISOString(),
    staffId: staffFilter || undefined,
    status: statusFilter || undefined,
  });
  const { data: highlightedReservation } = useReservation(highlightId);

  // Handle highlight from URL
  useEffect(() => {
    if (highlightId) {
      const res = highlightedReservation || reservations.find((r) => r.id === highlightId);
      if (res) {
        setSelectedReservation(res);
        setShowDetailModal(true);
        // Clear highlight param
        const params = new URLSearchParams(searchParams);
        params.delete('highlight');
        setSearchParams(params, { replace: true });
      }
    }
  }, [highlightId, highlightedReservation, reservations, searchParams, setSearchParams]);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  function handlePrev() {
    setSelectedDate(view === 'calendar' ? addDays(selectedDate, -7) : addDays(selectedDate, -1));
  }

  function handleNext() {
    setSelectedDate(view === 'calendar' ? addDays(selectedDate, 7) : addDays(selectedDate, 1));
  }

  function handleReservationClick(res) {
    setSelectedReservation(res);
    setShowDetailModal(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Randevular</h1>
          <p className="text-sm text-gray-500 mt-1">
            {view === 'calendar'
              ? `${format(weekStart, 'dd MMM', { locale: tr })} - ${format(weekEnd, 'dd MMM yyyy', { locale: tr })}`
              : format(selectedDate, 'dd MMMM yyyy, EEEE', { locale: tr })}
          </p>
        </div>
        <Button onClick={() => setShowNewModal(true)}>
          <Plus className="w-4 h-4" />
          Yeni Randevu
        </Button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handlePrev}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelectedDate(new Date())}
          >
            Bugün
          </Button>
          <Button variant="secondary" size="sm" onClick={handleNext}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('list')}
            className={`p-2 rounded-lg transition-colors ${
              view === 'list' ? 'bg-pink-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView('calendar')}
            className={`p-2 rounded-lg transition-colors ${
              view === 'calendar' ? 'bg-pink-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
          </button>
        </div>

        <Select
          value={staffFilter}
          onChange={(e) => setStaffFilter(e.target.value)}
          className="w-40"
        >
          <option value="">Tüm Personel</option>
          {staffList.map((staff) => (
            <option key={staff.id} value={staff.id}>{staff.full_name}</option>
          ))}
        </Select>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-40"
        >
          <option value="">Tüm Durumlar</option>
          <option value="pending">Bekliyor</option>
          <option value="confirmed">Onaylandı</option>
          <option value="completed">Tamamlandı</option>
          <option value="cancelled">İptal Edildi</option>
          <option value="no_show">Gelmedi</option>
        </Select>
      </div>

      {/* Content */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : view === 'list' ? (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          {reservations.length === 0 ? (
            <EmptyState message="Bu tarih için randevu bulunmuyor." icon={CalendarDays} />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Saat</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Müşteri</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Personel</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hizmetler</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tutar</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reservations.map((res) => (
                    <tr
                      key={res.id}
                      onClick={() => handleReservationClick(res)}
                      className={`hover:bg-gray-50 cursor-pointer transition-colors ${
                        res.id === highlightId ? 'bg-pink-50' : ''
                      }`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-medium text-gray-900">{formatTime(res.start_at)}</span>
                        <span className="text-xs text-gray-400 ml-1">- {formatTime(res.end_at)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-gray-900">{res.customer?.full_name}</p>
                        <p className="text-xs text-gray-500">{res.customer?.phone}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-gray-700">{res.staff?.full_name}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-gray-700">
                          {res.reservation_services?.map(s => s.service?.name).join(', ') || '-'}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-900">{formatCurrency(res.total_price)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={res.reservation_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Calendar view */
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="grid grid-cols-7 border-b border-gray-200">
            {weekDays.map((day) => (
              <div key={day.toISOString()} className="px-2 py-3 text-center border-r border-gray-200 last:border-r-0">
                <p className="text-xs font-medium text-gray-500 uppercase">
                  {format(day, 'EEE', { locale: tr })}
                </p>
                <p className={`text-sm font-semibold mt-1 ${
                  format(day, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')
                    ? 'text-pink-600'
                    : 'text-gray-900'
                }`}>
                  {format(day, 'd')}
                </p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {weekDays.map((day) => {
              const dayReservations = reservations.filter(
                (r) => format(new Date(r.start_at), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd')
              );
              return (
                <div key={day.toISOString()} className="min-h-[200px] p-2 border-r border-gray-200 last:border-r-0">
                  {dayReservations.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center mt-4">Boş</p>
                  ) : (
                    <div className="space-y-1">
                      {dayReservations.map((res) => (
                        <button
                          key={res.id}
                          onClick={() => handleReservationClick(res)}
                          className={`w-full text-left p-2 rounded-lg text-xs transition-colors ${
                            res.reservation_status === 'cancelled'
                              ? 'bg-red-50 text-red-700'
                              : res.reservation_status === 'completed'
                              ? 'bg-green-50 text-green-700'
                              : res.reservation_status === 'no_show'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-pink-50 text-pink-700 hover:bg-pink-100'
                          }`}
                        >
                          <p className="font-medium">{formatTime(res.start_at)}</p>
                          <p className="truncate">{res.customer?.full_name}</p>
                          <p className="truncate text-gray-500">{res.staff?.full_name}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals */}
      <NewReservationModal isOpen={showNewModal} onClose={() => setShowNewModal(false)} />
      <ReservationDetailModal
        reservation={selectedReservation}
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
      />
    </div>
  );
}
