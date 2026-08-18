import { useState } from 'react';
import { Plus, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePayments, useCreatePayment, useUpdatePayment, usePaymentSummary } from '../hooks/usePayments';
import { useCustomers } from '../hooks/useCustomers';
import { useReservations } from '../hooks/useReservations';
import { useAllCustomerPackages } from '../hooks/usePackages';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import { Input, Button, Select } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function Payments() {
  const [showModal, setShowModal] = useState(false);
  const [paymentType, setPaymentType] = useState('reservation'); // 'reservation' | 'package'
  const [form, setForm] = useState({ customer_id: '', reservation_id: '', customer_package_id: '', amount: '', payment_method: 'cash', payment_status: 'paid', notes: '' });
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');

  const { data: payments = [], isLoading } = usePayments({ status: statusFilter || undefined, method: methodFilter || undefined });
  const { data: paymentSummary } = usePaymentSummary();
  const { data: customersData = { data: [], count: 0 } } = useCustomers({ pageSize: 100 });
  const customers = customersData.data || [];
  const { data: reservations = [] } = useReservations({});
  const { data: customerPackages = [] } = useAllCustomerPackages();

  const createPayment = useCreatePayment();
  const updatePayment = useUpdatePayment();

  async function handleSubmit() {
    if (!form.customer_id || !form.amount) {
      toast.error('Müşteri ve tutar zorunludur.');
      return;
    }
    if (paymentType === 'reservation' && !form.reservation_id) {
      toast.error('Randevu seçin.');
      return;
    }
    if (paymentType === 'package' && !form.customer_package_id) {
      toast.error('Paket seçin.');
      return;
    }
    setLoading(true);
    try {
      const data = {
        customer_id: form.customer_id,
        amount: parseFloat(form.amount),
        payment_method: form.payment_method,
        payment_status: form.payment_status,
        paid_at: form.payment_status === 'paid' ? new Date().toISOString() : null,
        notes: form.notes || null,
      };
      if (paymentType === 'reservation') {
        data.reservation_id = form.reservation_id;
      } else {
        data.customer_package_id = form.customer_package_id;
      }
      await createPayment.mutateAsync(data);
      toast.success('Ödeme eklendi!');
      setShowModal(false);
      setForm({ customer_id: '', reservation_id: '', customer_package_id: '', amount: '', payment_method: 'cash', payment_status: 'paid', notes: '' });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(payment, newStatus) {
    try {
      await updatePayment.mutateAsync({
        id: payment.id,
        updates: {
          payment_status: newStatus,
          paid_at: newStatus === 'paid' ? new Date().toISOString() : payment.paid_at,
        },
      });
      toast.success('Ödeme durumu güncellendi!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const filteredReservations = reservations.filter((r) => r.customer_id === form.customer_id);
  const filteredPackages = customerPackages.filter((p) => p.customer_id === form.customer_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ödemeler</h1>
          <p className="text-sm text-gray-500 mt-1">{payments.length} ödeme</p>
        </div>
        <Button onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4" />
          Yeni Ödeme
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <p className="text-sm text-gray-500">Bugün</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{formatCurrency(paymentSummary?.today)}</p>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <p className="text-sm text-gray-500">Bu Hafta</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{formatCurrency(paymentSummary?.week)}</p>
        </div>
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <p className="text-sm text-gray-500">Bu Ay</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{formatCurrency(paymentSummary?.month)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
          <option value="">Tüm Durumlar</option>
          <option value="pending">Bekliyor</option>
          <option value="paid">Ödendi</option>
          <option value="failed">Başarısız</option>
          <option value="refunded">İade Edildi</option>
        </Select>
        <Select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="w-40">
          <option value="">Tüm Yöntemler</option>
          <option value="cash">Nakit</option>
          <option value="credit_card">Kredi Kartı</option>
          <option value="bank_transfer">Havale</option>
          <option value="online">Online</option>
        </Select>
      </div>

      {/* Payments list */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : payments.length === 0 ? (
        <EmptyState message="Ödeme bulunmuyor." icon={CreditCard} />
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Müşteri</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tutar</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Yöntem</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tarih</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">İşlem</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-gray-900">{payment.customer?.full_name}</p>
                      <p className="text-xs text-gray-500">
                        {payment.reservation ? 'Randevu' : payment.customer_package ? 'Paket' : '-'}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-gray-900">{formatCurrency(payment.amount)}</span>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={payment.payment_method} type="payment" />
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={payment.payment_status} type="payment" />
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{formatDateTime(payment.paid_at)}</span>
                    </td>
                    <td className="px-6 py-4">
                      <Select
                        value={payment.payment_status}
                        onChange={(e) => handleStatusChange(payment, e.target.value)}
                        className="w-32"
                      >
                        <option value="pending">Bekliyor</option>
                        <option value="paid">Ödendi</option>
                        <option value="failed">Başarısız</option>
                        <option value="refunded">İade</option>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create payment modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Yeni Ödeme" size="lg">
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setPaymentType('reservation')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              paymentType === 'reservation' ? 'bg-pink-600 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            Randevu Ödemesi
          </button>
          <button
            onClick={() => setPaymentType('package')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              paymentType === 'package' ? 'bg-pink-600 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            Paket Ödemesi
          </button>
        </div>

        <Select
          label="Müşteri *"
          value={form.customer_id}
          onChange={(e) => setForm({ ...form, customer_id: e.target.value, reservation_id: '', customer_package_id: '' })}
        >
          <option value="">Müşteri seçin</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>{customer.full_name}</option>
          ))}
        </Select>

        {paymentType === 'reservation' ? (
          <Select
            label="Randevu *"
            value={form.reservation_id}
            onChange={(e) => setForm({ ...form, reservation_id: e.target.value })}
          >
            <option value="">Randevu seçin</option>
            {filteredReservations.map((res) => (
              <option key={res.id} value={res.id}>
                {formatDateTime(res.start_at)} - {formatCurrency(res.total_price)}
              </option>
            ))}
          </Select>
        ) : (
          <Select
            label="Paket *"
            value={form.customer_package_id}
            onChange={(e) => setForm({ ...form, customer_package_id: e.target.value })}
          >
            <option value="">Paket seçin</option>
            {filteredPackages.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>
                {pkg.package_name} - {formatCurrency(pkg.price)}
              </option>
            ))}
          </Select>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Tutar (₺) *"
            type="number"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
          <Select
            label="Yöntem *"
            value={form.payment_method}
            onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
          >
            <option value="cash">Nakit</option>
            <option value="credit_card">Kredi Kartı</option>
            <option value="bank_transfer">Havale</option>
            <option value="online">Online</option>
          </Select>
        </div>

        <Select
          label="Durum"
          value={form.payment_status}
          onChange={(e) => setForm({ ...form, payment_status: e.target.value })}
        >
          <option value="pending">Bekliyor</option>
          <option value="paid">Ödendi</option>
          <option value="failed">Başarısız</option>
        </Select>

        <Input
          label="Notlar"
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          placeholder="Ödeme notu"
        />

        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowModal(false)}>Vazgeç</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Kaydediliyor...' : 'Ödeme Ekle'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}