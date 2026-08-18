import { useState } from 'react';
import { Plus, Scissors, Pencil, FolderPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useServices, useServiceCategories, useCreateService, useUpdateService, useCreateCategory, useUpdateCategory } from '../hooks/useServices';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import { Input, Button, Textarea, Select, Toggle } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency } from '../utils/format';

export default function Services() {
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [serviceForm, setServiceForm] = useState({ name: '', description: '', duration_minutes: 30, price: '', category_id: '', is_active: true });
  const [categoryForm, setCategoryForm] = useState({ name: '' });
  const [loading, setLoading] = useState(false);

  const { data: services = [], isLoading } = useServices({ includeInactive: true });
  const { data: categories = [] } = useServiceCategories();
  const createService = useCreateService();
  const updateService = useUpdateService();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();

  function openCreateService() {
    setEditingService(null);
    setServiceForm({ name: '', description: '', duration_minutes: 30, price: '', category_id: categories[0]?.id || '', is_active: true });
    setShowServiceModal(true);
  }

  function openEditService(service) {
    setEditingService(service);
    setServiceForm({
      name: service.name,
      description: service.description || '',
      duration_minutes: service.duration_minutes,
      price: service.price,
      category_id: service.category_id,
      is_active: service.is_active,
    });
    setShowServiceModal(true);
  }

  function openCreateCategory() {
    setEditingCategory(null);
    setCategoryForm({ name: '' });
    setShowCategoryModal(true);
  }

  function openEditCategory(category) {
    setEditingCategory(category);
    setCategoryForm({ name: category.name });
    setShowCategoryModal(true);
  }

  async function handleServiceSubmit() {
    if (!serviceForm.name || !serviceForm.price || !serviceForm.category_id) {
      toast.error('İsim, fiyat ve kategori zorunludur.');
      return;
    }
    setLoading(true);
    try {
      const data = {
        ...serviceForm,
        price: parseFloat(serviceForm.price),
        duration_minutes: parseInt(serviceForm.duration_minutes),
      };
      if (editingService) {
        await updateService.mutateAsync({ id: editingService.id, updates: data });
        toast.success('Hizmet güncellendi!');
      } else {
        await createService.mutateAsync(data);
        toast.success('Hizmet eklendi!');
      }
      setShowServiceModal(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleCategorySubmit() {
    if (!categoryForm.name) {
      toast.error('Kategori adı zorunludur.');
      return;
    }
    setLoading(true);
    try {
      if (editingCategory) {
        await updateCategory.mutateAsync({ id: editingCategory.id, updates: categoryForm });
        toast.success('Kategori güncellendi!');
      } else {
        await createCategory.mutateAsync(categoryForm);
        toast.success('Kategori eklendi!');
      }
      setShowCategoryModal(false);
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
          <h1 className="text-2xl font-bold text-gray-900">Hizmetler</h1>
          <p className="text-sm text-gray-500 mt-1">{services.length} hizmet</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={openCreateCategory}>
            <FolderPlus className="w-4 h-4" />
            Kategori Ekle
          </Button>
          <Button onClick={openCreateService}>
            <Plus className="w-4 h-4" />
            Yeni Hizmet
          </Button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={4} />
      ) : services.length === 0 ? (
        <EmptyState message="Henüz hizmet bulunmuyor." icon={Scissors} />
      ) : (
        <div className="space-y-4">
          {categories.map((category) => {
            const categoryServices = services.filter((s) => s.category_id === category.id);
            if (categoryServices.length === 0) return null;
            return (
              <div key={category.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-b border-gray-200">
                  <h2 className="font-semibold text-gray-900">{category.name}</h2>
                  <button
                    onClick={() => openEditCategory(category)}
                    className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-500"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                <div className="divide-y divide-gray-100">
                  {categoryServices.map((service) => (
                    <div key={service.id} className="flex items-center justify-between px-6 py-4 hover:bg-gray-50">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-gray-900">{service.name}</p>
                          {!service.is_active && (
                            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Pasif</span>
                          )}
                        </div>
                        {service.description && (
                          <p className="text-xs text-gray-500 mt-0.5">{service.description}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">{service.duration_minutes} dk</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-medium text-gray-900">{formatCurrency(service.price)}</span>
                        <button
                          onClick={() => openEditService(service)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-pink-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Service modal */}
      <Modal
        isOpen={showServiceModal}
        onClose={() => setShowServiceModal(false)}
        title={editingService ? 'Hizmet Düzenle' : 'Yeni Hizmet'}
      >
        <Input
          label="Hizmet Adı *"
          value={serviceForm.name}
          onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
          placeholder="Hizmet adı"
        />
        <Textarea
          label="Açıklama"
          value={serviceForm.description}
          onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
          placeholder="Hizmet açıklaması"
          rows={2}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Süre (dk) *"
            type="number"
            value={serviceForm.duration_minutes}
            onChange={(e) => setServiceForm({ ...serviceForm, duration_minutes: e.target.value })}
          />
          <Input
            label="Fiyat (₺) *"
            type="number"
            value={serviceForm.price}
            onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
          />
        </div>
        <Select
          label="Kategori *"
          value={serviceForm.category_id}
          onChange={(e) => setServiceForm({ ...serviceForm, category_id: e.target.value })}
        >
          <option value="">Kategori seçin</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </Select>
        {editingService && (
          <Toggle
            label="Aktif"
            checked={serviceForm.is_active}
            onChange={(val) => setServiceForm({ ...serviceForm, is_active: val })}
            description="Pasif hizmetler yeni randevularda seçilemez"
          />
        )}
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowServiceModal(false)}>Vazgeç</Button>
          <Button onClick={handleServiceSubmit} disabled={loading}>
            {loading ? 'Kaydediliyor...' : editingService ? 'Güncelle' : 'Ekle'}
          </Button>
        </div>
      </Modal>

      {/* Category modal */}
      <Modal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title={editingCategory ? 'Kategori Düzenle' : 'Yeni Kategori'}
      >
        <Input
          label="Kategori Adı *"
          value={categoryForm.name}
          onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
          placeholder="Kategori adı"
        />
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowCategoryModal(false)}>Vazgeç</Button>
          <Button onClick={handleCategorySubmit} disabled={loading}>
            {loading ? 'Kaydediliyor...' : editingCategory ? 'Güncelle' : 'Ekle'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}