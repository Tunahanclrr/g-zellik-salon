import { useState } from 'react';
import { CalendarX, Clock, Phone, User, Scissors, StickyNote } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import ConfirmModal from './ui/ConfirmModal';
import { Select, Button } from './ui/FormInputs';
import StatusBadge from './ui/StatusBadge';
import { useUpdateReservation } from '../hooks/useReservations';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatCurrency, formatPhone } from '../utils/format';

export default function ReservationDetailModal({ reservation, isOpen, onClose }) {
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [newTime, setNewTime] = useState('');
  const [editingTime, setEditingTime] = useState(false);
  const [loading, setLoading] = useState(false);
  const updateReservation = useUpdateReservation();

  if (!reservation) return null;

  const statusOptions = [
    { value: 'pending', label: 'Bekliyor' },
    { value: 'confirmed', label: 'Onaylandı' },
    { value: 'completed', label: 'Tamamlandı' },
    { value: 'no_show', label: 'Gelmedi' },
  ];

  async function handleStatusChange(e) {
    const newStatus = e.target.value;
    if (newStatus === reservation.reservation_status) return;
    setLoading(true);
    try {
      await updateReservation.mutateAsync({
        id: reservation.id,
        updates: { reservation_status: newStatus },
      });
      toast.success('Durum güncellendi!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleTimeChange() {
    if (!newTime) return;
    setLoading(true);
    try {
      const datePart = reservation.start_at.split('T')[0];
      const newStartAt = new Date(`${datePart}T${newTime}:00+03:00`).toISOString();
      await updateReservation.mutateAsync({
        id: reservation.id,
        updates: { start_at: newStartAt },
      });
      toast.success('Randevu saati güncellendi!');
      setEditingTime(false);
      setNewTime('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    setLoading(true);
    try {
      await updateReservation.mutateAsync({
        id: reservation.id,
        updates: { reservation_status: 'cancelled' },
      });
      toast.success('Randevu iptal edildi!');
      setShowCancelConfirm(false);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Randevu Detayı" size="lg">
        <div className="space-y-6">
          {/* Customer info */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-pink-100 rounded-full">
                <User className="w-6 h-6 text-pink-600" />
              </div>
              <div>
                <p className="text-lg font-semibold text-gray-900">{reservation.customer?.full_name}</p>
                <p className="text-sm text-gray-500 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {formatPhone(reservation.customer?.phone)}
                </p>
              </div>
            </div>
            <StatusBadge status={reservation.reservation_status} />
          </div>

          {/* Time info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5" />
                Başlangıç
              </p>
              <p className="text-sm font-medium text-gray-900">{formatDateTime(reservation.start_at)}</p>
              {!editingTime ? (
                <button
                  onClick={() => setEditingTime(true)}
                  className="mt-2 text-xs text-pink-600 hover:text-pink-700"
                >
                  Saati değiştir
                </button>
              ) : (
                <div className="mt-2 flex gap-2">
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="px-2 py-1 border border-gray-300 rounded text-sm"
                  />
                  <Button size="sm" onClick={handleTimeChange} disabled={loading}>
                    Kaydet
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditingTime(false)}>
                    Vazgeç
                  </Button>
                </div>
              )}
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5" />
                Bitiş
              </p>
              <p className="text-sm font-medium text-gray-900">{formatDateTime(reservation.end_at)}</p>
            </div>
          </div>

          {/* Staff */}
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-500 mb-1">Personel</p>
            <p className="text-sm font-medium text-gray-900">{reservation.staff?.full_name}</p>
            <p className="text-xs text-gray-500">{reservation.staff?.title}</p>
          </div>

          {/* Services */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
              <Scissors className="w-4 h-4" />
              Hizmetler
            </p>
            <div className="space-y-2">
              {reservation.reservation_services?.map((rs) => (
                <div key={rs.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{rs.service?.name}</p>
                    <p className="text-xs text-gray-500">{rs.duration_minutes} dk</p>
                  </div>
                  <span className="text-sm font-medium text-gray-900">{formatCurrency(rs.price)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-200">
              <span className="text-sm text-gray-600">Toplam</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(reservation.total_price)}</span>
            </div>
          </div>

          {/* Notes */}
          {reservation.notes && (
            <div className="p-4 bg-amber-50 rounded-lg">
              <p className="text-xs text-amber-700 flex items-center gap-1 mb-1">
                <StickyNote className="w-3.5 h-3.5" />
                Notlar
              </p>
              <p className="text-sm text-gray-700">{reservation.notes}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-200">
            <div className="flex items-center gap-2">
              <Select
                value={reservation.reservation_status}
                onChange={handleStatusChange}
                className="w-40"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
            </div>
            <div className="flex gap-2">
              {reservation.reservation_status !== 'cancelled' && (
                <Button
                  variant="danger"
                  onClick={() => setShowCancelConfirm(true)}
                  disabled={loading}
                >
                  <CalendarX className="w-4 h-4" />
                  İptal Et
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={showCancelConfirm}
        onClose={() => setShowCancelConfirm(false)}
        onConfirm={handleCancel}
        title="Randevuyu İptal Et"
        message={`${reservation.customer?.full_name} için ${formatDateTime(reservation.start_at)} tarihli randevu iptal edilecek. Emin misiniz?`}
        confirmText="Evet, İptal Et"
        danger
        loading={loading}
      />
    </>
  );
}