import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, User, Phone, Calendar, StickyNote, Package, CreditCard, CalendarDays, Plus, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCustomer, useCustomerReservations, useCustomerPackages, useCustomerPayments, useUpdateCustomer } from '../hooks/useCustomers';
import { usePackages, useSellPackage, useUsePackageSession } from '../hooks/usePackages';
import { useStaff } from '../hooks/useStaff';
import { ListSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import StatusBadge from '../components/ui/StatusBadge';
import { Input, Button, Textarea, Select } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatCurrency, formatPhone, formatDate } from '../utils/format';

export default function CustomerDetail() {
  const { id } = useParams();
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [showSellPackage, setShowSellPackage] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [useSessionPkg, setUseSessionPkg] = useState(null);
  const [useSessionStaff, setUseSessionStaff] = useState('');
  const [useSessionNotes, setUseSessionNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const { data: customer, isLoading: loadingCustomer } = useCustomer(id);
  const { data: reservations = [], isLoading: loadingReservations } = useCustomerReservations(id);
  const { data: packages = [], isLoading: loadingPackages } = useCustomerPackages(id);
  const { data: payments = [], isLoading: loadingPayments } = useCustomerPayments(id);
  const { data: packageTemplates = [] } = usePackages();
  const { data: staffList = [] } = useStaff({ isActive: true });

  const updateCustomer = useUpdateCustomer();
  const sellPackage = useSellPackage();
  const useSession = useUsePackageSession();

  function startEdit() {
    setEditForm({
      full_name: customer.full_name,
      phone: customer.phone,
      birth_date: customer.birth_date || '',
      notes: customer.notes || '',
    });
    setEditing(true);
  }

  async function handleUpdate() {
    setLoading(true);
    try {
      await updateCustomer.mutateAsync({ id, updates: editForm });
      toast.success('Müşteri güncellendi!');
      setEditing(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleSellPackage() {
    if (!selectedPackage) {
      toast.error('Paket seçin.');
      return;
    }
    const pkg = packageTemplates.find((p) => p.id === selectedPackage);
    setLoading(true);
    try {
      await sellPackage.mutateAsync({
        customerId: id,
        packageId: selectedPackage,
        payment: {
          amount: paymentAmount ? parseFloat(paymentAmount) : pkg.price,
          payment_method: paymentMethod,
          payment_status: 'paid',
        },
      });
      toast.success('Paket satıldı!');
      setShowSellPackage(false);
      setSelectedPackage('');
      setPaymentAmount('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleUseSession() {
    if (!useSessionPkg) return;
    setLoading(true);
    try {
      await useSession.mutateAsync({
        customerPackageId: useSessionPkg.id,
        staffId: useSessionStaff || null,
        notes: useSessionNotes || null,
      });
      toast.success('Seans kullanıldı!');
      setUseSessionPkg(null);
      setUseSessionStaff('');
      setUseSessionNotes('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  if (loadingCustomer) {
    return <ListSkeleton count={5} />;
  }

  if (!customer) {
    return <EmptyState message="Müşteri bulunamadı." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/customers" className="p-2 rounded-lg hover:bg-gray-100">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{customer.full_name}</h1>
          <p className="text-sm text-gray-500">Müşteri Detayı</p>
        </div>
      </div>

      {/* Basic info */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-pink-100 rounded-full">
              <User className="w-8 h-8 text-pink-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">{customer.full_name}</h2>
              <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {formatPhone(customer.phone)}
                </span>
                {customer.birth_date && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDate(customer.birth_date)}
                  </span>
                )}
              </div>
            </div>
          </div>
          {!editing ? (
            <Button variant="secondary" onClick={startEdit}>Düzenle</Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(false)}>Vazgeç</Button>
              <Button onClick={handleUpdate} disabled={loading}>Kaydet</Button>
            </div>
          )}
        </div>

        {editing ? (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Ad Soyad"
              value={editForm.full_name}
              onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
            />
            <Input
              label="Telefon"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
            />
            <Input
              label="Doğum Tarihi"
              type="date"
              value={editForm.birth_date}
              onChange={(e) => setEditForm({ ...editForm, birth_date: e.target.value })}
            />
            <Textarea
              label="Notlar"
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              rows={3}
            />
          </div>
        ) : (
          customer.notes && (
            <div className="mt-4 p-4 bg-amber-50 rounded-lg">
              <p className="text-xs text-amber-700 flex items-center gap-1 mb-1">
                <StickyNote className="w-3.5 h-3.5" />
                Notlar
              </p>
              <p className="text-sm text-gray-700">{customer.notes}</p>
            </div>
          )
        )}
      </div>

      {/* Packages */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-pink-600" />
            Paketler
          </h2>
          <Button size="sm" onClick={() => setShowSellPackage(true)}>
            <Plus className="w-4 h-4" />
            Yeni Paket Sat
          </Button>
        </div>
        <div className="p-4">
          {loadingPackages ? (
            <ListSkeleton count={2} />
          ) : packages.length === 0 ? (
            <EmptyState message="Bu müşterinin paketi bulunmuyor." icon={Package} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {packages.map((pkg) => (
                <div key={pkg.id} className={`p-4 rounded-lg border ${
                  pkg.status === 'active' ? 'bg-green-50 border-green-200' :
                  pkg.status === 'expired' ? 'bg-gray-50 border-gray-200' :
                  'bg-blue-50 border-blue-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900">{pkg.package_name}</p>
                    <StatusBadge status={pkg.status} type="package" />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs text-gray-600">
                      {pkg.sessions_used} / {pkg.sessions_total} seans
                    </span>
                    <span className="text-xs font-medium text-gray-900">
                      {pkg.sessions_remaining} kaldı
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-pink-600 rounded-full"
                      style={{ width: `${(pkg.sessions_used / pkg.sessions_total) * 100}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Bitiş: {formatDate(pkg.expires_at)}
                  </p>
                  {pkg.status === 'active' && pkg.sessions_remaining > 0 && (
                    <Button
                      size="sm"
                      variant="success"
                      className="mt-3 w-full"
                      onClick={() => setUseSessionPkg(pkg)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Seans Kullan
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Reservations */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-pink-600" />
            Randevu Geçmişi
          </h2>
        </div>
        <div className="p-4">
          {loadingReservations ? (
            <ListSkeleton count={3} />
          ) : reservations.length === 0 ? (
            <EmptyState message="Bu müşterinin randevusu bulunmuyor." icon={CalendarDays} />
          ) : (
            <div className="space-y-2">
              {reservations.map((res) => (
                <div key={res.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{formatDateTime(res.start_at)}</p>
                    <p className="text-xs text-gray-500">
                      {res.staff?.full_name} • {res.reservation_services?.map(s => s.service?.name).join(', ') || 'Hizmet yok'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(res.total_price)}</span>
                    <StatusBadge status={res.reservation_status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Payments */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-pink-600" />
            Ödeme Geçmişi
          </h2>
        </div>
        <div className="p-4">
          {loadingPayments ? (
            <ListSkeleton count={2} />
          ) : payments.length === 0 ? (
            <EmptyState message="Bu müşterinin ödemesi bulunmuyor." icon={CreditCard} />
          ) : (
            <div className="space-y-2">
              {payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{formatCurrency(payment.amount)}</p>
                    <p className="text-xs text-gray-500">{formatDateTime(payment.paid_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={payment.payment_method} type="payment" />
                    <StatusBadge status={payment.payment_status} type="payment" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sell package modal */}
      <Modal isOpen={showSellPackage} onClose={() => setShowSellPackage(false)} title="Yeni Paket Sat">
        <Select label="Paket *" value={selectedPackage} onChange={(e) => setSelectedPackage(e.target.value)}>
          <option value="">Paket seçin</option>
          {packageTemplates.map((pkg) => (
            <option key={pkg.id} value={pkg.id}>
              {pkg.name} - {pkg.total_sessions} seans - {formatCurrency(pkg.price)}
            </option>
          ))}
        </Select>
        <Select label="Ödeme Yöntemi" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
          <option value="cash">Nakit</option>
          <option value="credit_card">Kredi Kartı</option>
          <option value="bank_transfer">Havale</option>
          <option value="online">Online</option>
        </Select>
        <Input
          label="Ödeme Tutarı"
          type="number"
          value={paymentAmount}
          onChange={(e) => setPaymentAmount(e.target.value)}
          placeholder="Boş bırakılırsa paket fiyatı kullanılır"
        />
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowSellPackage(false)}>Vazgeç</Button>
          <Button onClick={handleSellPackage} disabled={loading}>
            {loading ? 'Satılıyor...' : 'Paketi Sat'}
          </Button>
        </div>
      </Modal>

      {/* Use session modal */}
      <Modal isOpen={!!useSessionPkg} onClose={() => setUseSessionPkg(null)} title="Seans Kullan">
        {useSessionPkg && (
          <div>
            <p className="text-sm text-gray-600 mb-4">
              <strong>{useSessionPkg.package_name}</strong> paketinden 1 seans kullanılacak.
              Kalan seans: {useSessionPkg.sessions_remaining}
            </p>
            <Select label="Personel" value={useSessionStaff} onChange={(e) => setUseSessionStaff(e.target.value)}>
              <option value="">Personel seçin (opsiyonel)</option>
              {staffList.map((staff) => (
                <option key={staff.id} value={staff.id}>{staff.full_name}</option>
              ))}
            </Select>
            <Textarea
              label="Notlar"
              value={useSessionNotes}
              onChange={(e) => setUseSessionNotes(e.target.value)}
              placeholder="Seans notu"
              rows={2}
            />
            <div className="flex justify-end gap-3 mt-4">
              <Button variant="secondary" onClick={() => setUseSessionPkg(null)}>Vazgeç</Button>
              <Button variant="success" onClick={handleUseSession} disabled={loading}>
                {loading ? 'İşleniyor...' : 'Seansı Kullan'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}