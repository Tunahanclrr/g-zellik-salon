import { useState } from 'react';
import { Plus, User, Phone, Power, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { useStaff, useCreateStaff, useUpdateStaff } from '../hooks/useStaff';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';
import { Input, Button, Textarea, Toggle } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { formatPhone } from '../utils/format';

export default function Staff() {
  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [showDeactivate, setShowDeactivate] = useState(null);
  const [form, setForm] = useState({ full_name: '', phone: '', title: '', notes: '', is_active: true });
  const [loading, setLoading] = useState(false);

  const { data: staffList = [], isLoading } = useStaff();
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();

  function openCreate() {
    setEditingStaff(null);
    setForm({ full_name: '', phone: '', title: '', notes: '', is_active: true });
    setShowModal(true);
  }

  function openEdit(staff) {
    setEditingStaff(staff);
    setForm({
      full_name: staff.full_name,
      phone: staff.phone,
      title: staff.title || '',
      notes: staff.notes || '',
      is_active: staff.is_active,
    });
    setShowModal(true);
  }

  async function handleSubmit() {
    if (!form.full_name || !form.phone) {
      toast.error('İsim ve telefon zorunludur.');
      return;
    }
    setLoading(true);
    try {
      if (editingStaff) {
        await updateStaff.mutateAsync({ id: editingStaff.id, updates: form });
        toast.success('Personel güncellendi!');
      } else {
        await createStaff.mutateAsync(form);
        toast.success('Personel eklendi!');
      }
      setShowModal(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleDeactivate() {
    setLoading(true);
    try {
      await updateStaff.mutateAsync({
        id: showDeactivate.id,
        updates: { is_active: false },
      });
      toast.success('Personel pasife alındı!');
      setShowDeactivate(null);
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
          <h1 className="text-2xl font-bold text-gray-900">Personel</h1>
          <p className="text-sm text-gray-500 mt-1">{staffList.length} personel</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="w-4 h-4" />
          Yeni Personel
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : staffList.length === 0 ? (
        <EmptyState message="Henüz personel bulunmuyor." icon={User} />
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Personel</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Telefon</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ünvan</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">İşlemler</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {staffList.map((staff) => (
                  <tr key={staff.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${staff.is_active ? 'bg-pink-100' : 'bg-gray-100'}`}>
                          <User className={`w-4 h-4 ${staff.is_active ? 'text-pink-600' : 'text-gray-400'}`} />
                        </div>
                        <span className="text-sm font-medium text-gray-900">{staff.full_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        {formatPhone(staff.phone)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{staff.title || '-'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        staff.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
                      }`}>
                        {staff.is_active ? 'Aktif' : 'Pasif'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openEdit(staff)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-pink-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {staff.is_active && (
                          <button
                            onClick={() => setShowDeactivate(staff)}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600"
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingStaff ? 'Personel Düzenle' : 'Yeni Personel'}
      >
        <Input
          label="Ad Soyad *"
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          placeholder="Personel adı"
        />
        <Input
          label="Telefon *"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="05XX XXX XX XX"
        />
        <Input
          label="Ünvan"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Örn. Güzellik Uzmanı"
        />
        <Textarea
          label="Notlar"
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          placeholder="Personel notları"
          rows={3}
        />
        {editingStaff && (
          <Toggle
            label="Aktif"
            checked={form.is_active}
            onChange={(val) => setForm({ ...form, is_active: val })}
            description="Pasif personel yeni randevu alamaz"
          />
        )}
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowModal(false)}>Vazgeç</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? 'Kaydediliyor...' : editingStaff ? 'Güncelle' : 'Ekle'}
          </Button>
        </div>
      </Modal>

      {/* Deactivate confirm */}
      <ConfirmModal
        isOpen={!!showDeactivate}
        onClose={() => setShowDeactivate(null)}
        onConfirm={handleDeactivate}
        title="Personeli Pasife Al"
        message={`${showDeactivate?.full_name} pasife alınacak. Bu personel yeni randevu alamayacak. Emin misiniz?`}
        confirmText="Evet, Pasife Al"
        danger
        loading={loading}
      />
    </div>
  );
}