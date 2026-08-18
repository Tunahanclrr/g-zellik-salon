import { useState } from 'react';
import { Plus, Package, Pencil, Users, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePackages, useCreatePackage, useUpdatePackage, useAllCustomerPackages } from '../hooks/usePackages';
import { useServices } from '../hooks/useServices';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import { Input, Button, Select, Toggle } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency, formatDate } from '../utils/format';

export default function Packages() {
  const [showModal, setShowModal] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);
  const [form, setForm] = useState({ name: '', service_id: '', total_sessions: 10, price: '', validity_days: 30, is_active: true });
  const [loading, setLoading] = useState(false);
  const [showAllPackages, setShowAllPackages] = useState(false);

  const { data: packages = [], isLoading } = usePackages({ includeInactive: true });
  const { data: services = [] } = useServices();
  const { data: allCustomerPackages = [], isLoading: loadingAllPackages } = useAllCustomerPackages();
  const createPackage = useCreatePackage();
  const updatePackage = useUpdatePackage();

  function openCreate() {
    setEditingPackage(null);
    setForm({ name: '', service_id: services[0]?.id || '', total_sessions: 10, price: '', validity_days: 30, is_active: true });
    setShowModal(true);
  }

  function openEdit(pkg) {
    setEditingPackage(pkg);
    setForm({
      name: pkg.name,
      service_id: pkg.service_id,
      total_sessions: pkg.total_sessions,
      price: pkg.price,
      validity_days: pkg.validity_days,
      is_active: pkg.is_active,
    });
    setShowModal(true);
  }

  async function handleSubmit() {
    if (!form.name || !form.service_id || !form.price) {
      toast.error('İsim, hizmet ve fiyat zorunludur.');
      return;
    }
    setLoading(true);
    try {
      const data = {
        ...form,
        price: parseFloat(form.price),
        total_sessions: parseInt(form.total_sessions),
        validity_days: parseInt(form.validity_days),
      };
      if (editingPackage) {
        await updatePackage.mutateAsync({ id: editingPackage.id, updates: data });
        toast.success('Paket güncellendi!');
      } else {
        await createPackage.mutateAsync(data);
        toast.success('Paket eklendi!');
      }
      setShowModal(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Paket Şablonları</h1>
          <p className="text-sm text-gray-500 mt-1">Müşterilere satılabilir paket tanımları</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Yeni Paket
        </Button>
      </div>

      {/* Package templates */}
      {isLoading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : packages.length === 0 ? (
        <EmptyState message="Henüz paket şablonu bulunmuyor." icon={Package} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <div key={pkg.id} className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">{pkg.name}</h3>
                  <p className="text-sm text-gray-500 mt-0.5">{pkg.service?.name}</p>
                </div>
                {!pkg.is_active && (
                  <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Pasif</span>
                )}
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Seans</span>
                  <span className="font-medium text-gray-900">{pkg.total_sessions} seans</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Geçerlilik</span>
                  <span className="font-medium text-gray-900">{pkg.validity_days} gün</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Fiyat</span>
                  <span className="font-bold text-pink-600">{formatCurrency(pkg.price)}</span>
                </div>
              </div>
              <button
                onClick={() => openEdit(pkg)}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2 text-sm text-gray-600 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Düzenle
              </button>
            </div>
          ))}
        </div>
      )}

      {/* All customer packages */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-pink-600" />
            Tüm Müşteri Paketleri
          </h2>
          <button
            onClick={() => setShowAllPackages(!showAllPackages)}
            className="text-sm text-pink-600 hover:text-pink-700"
          >
            {showAllPackages ? 'Gizle' : 'Göster'}
          </button>
        </div>
        {showAllPackages && (
          <div className="p-4">
            {loadingAllPackages ? (
              <TableSkeleton rows={4} cols={5} />
            ) : allCustomerPackages.length === 0 ? (
              <EmptyState message="Henüz satılmış paket bulunmuyor." icon={Package} />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Müşteri</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Paket</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kalan Seans</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bitiş Tarihi</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {allCustomerPackages.map((pkg) => (
                      <tr key={pkg.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{pkg.customer_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{pkg.package_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{pkg.sessions_remaining}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          <span className={`flex items-center gap-1 ${pkg.is_expired ? 'text-red-600' : ''}`}>
                            <Clock className="w-3.5 h-3.5" />
                            {formatDate(pkg.expires_at)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            pkg.status === 'active' ? 'bg-green-100 text-green-800' :
                            pkg.status === 'expired' ? 'bg-gray-200 text-gray-700' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {pkg.status === 'active' ? 'Aktif' : pkg.status === 'expired' ? 'Süresi Doldu' : 'Tamamlandı'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Package modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingPackage ? 'Paket Düzenle' : 'Yeni Paket'}
      >
        <Input
          label="Paket Adı *"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Örn. 10 Seans Lazer Epilasyon"
        />
        <Select
          label="Bağlı Hizmet *"
          value={form.service_id}
          onChange={(e) => setForm({ ...form, service_id: e.target.value })}
        >
          <option value="">Hizmet seçin</option>
          {services.map((service) => (
            <option key={service.id} value={service.id}>{service.name}</option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Toplam Seans *"
            type="number"
            value={form.total_sessions}
            onChange={(e) => setForm({ ...form, total_sessions: e.target.value })}
          />
          <Input
            label="Geçerlilik (gün) *"
            type="number"
            value={form.validity_days}
            onChange={(e) => setForm({ ...form, validity_days: e.target.value })}
          />
        </div>
        <Input
          label="Fiyat (₺) *"
          type="number"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: e.target.value })}
        />
        {editingPackage && (
          <Toggle
            label="Aktif"
            checked={form.is_active}
            onChange={(val) => setForm({ ...form, is_active: val })}
            description="Pasif paketler yeni satışlarda seçilemez"
          />
        )}
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowModal(false)}>Vazgeç</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Kaydediliyor...' : editingPackage ? 'Güncelle' : 'Ekle'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}