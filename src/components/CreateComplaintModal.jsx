import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import { Input, Select, Textarea, Button } from './ui/FormInputs';
import { useCustomers } from '../hooks/useCustomers';
import { useCreateComplaint } from '../hooks/useComplaints';
import { getErrorMessage } from '../utils/errors';

const initialForm = { customer_id: '', category: 'randevu', severity: 'medium', complaint: '' };

export default function CreateComplaintModal({ isOpen, onClose }) {
  const [form, setForm] = useState(initialForm);
  const [customerSearch, setCustomerSearch] = useState('');
  const createComplaint = useCreateComplaint();
  const { data, isLoading: loadingCustomers } = useCustomers({
    search: customerSearch.trim().length >= 2 ? customerSearch.trim() : undefined,
    pageSize: 10,
  });
  const customers = data?.data || [];

  function closeModal() {
    if (createComplaint.isPending) return;
    setForm(initialForm);
    setCustomerSearch('');
    onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.customer_id || !form.complaint.trim()) {
      toast.error('Müşteri ve şikâyet açıklaması zorunludur.');
      return;
    }
    try {
      await createComplaint.mutateAsync({ ...form, complaint: form.complaint.trim(), status: 'pending' });
      toast.success('Şikâyet kaydı oluşturuldu.');
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={closeModal} title="Manuel Şikâyet Ekle">
      <form onSubmit={handleSubmit}>
        <Input label="Müşteri ara *" value={customerSearch} onChange={(e) => { setCustomerSearch(e.target.value); setForm((value) => ({ ...value, customer_id: '' })); }} placeholder="Ad veya telefon yazın" />
        {customerSearch.trim().length >= 2 && (
          <Select label="Müşteri seç *" value={form.customer_id} onChange={(e) => setForm((value) => ({ ...value, customer_id: e.target.value }))} disabled={loadingCustomers}>
            <option value="">{loadingCustomers ? 'Müşteriler aranıyor...' : 'Müşteri seçin'}</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.full_name} — {customer.phone}</option>)}
          </Select>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Select label="Kategori" value={form.category} onChange={(e) => setForm((value) => ({ ...value, category: e.target.value }))}>
            <option value="hizmet_kalitesi">Hizmet Kalitesi</option><option value="personel">Personel</option><option value="randevu">Randevu</option><option value="fiyat">Fiyat</option><option value="hijyen">Hijyen</option><option value="urun">Ürün</option><option value="diger">Diğer</option>
          </Select>
          <Select label="Önem" value={form.severity} onChange={(e) => setForm((value) => ({ ...value, severity: e.target.value }))}>
            <option value="low">Düşük</option><option value="medium">Orta</option><option value="high">Yüksek</option>
          </Select>
        </div>
        <Textarea label="Şikâyet açıklaması *" value={form.complaint} onChange={(e) => setForm((value) => ({ ...value, complaint: e.target.value }))} placeholder="Müşterinin yaşadığı sorunu yazın..." rows={5} />
        <div className="mt-6 flex justify-end gap-3"><Button type="button" variant="secondary" onClick={closeModal}>Vazgeç</Button><Button type="submit" disabled={createComplaint.isPending}>{createComplaint.isPending ? 'Kaydediliyor...' : 'Şikâyeti Kaydet'}</Button></div>
      </form>
    </Modal>
  );
}
