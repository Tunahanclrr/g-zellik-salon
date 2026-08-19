import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import { Button, Select, Textarea } from './ui/FormInputs';
import { useUpdateComplaint, useRetellCall } from '../hooks/useComplaints';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, formatPhone } from '../utils/format';
import { Phone, User, MessageSquare, AlertTriangle } from 'lucide-react';

const CATEGORY_LABELS = { hizmet_kalitesi: 'Hizmet Kalitesi', personel: 'Personel', randevu: 'Randevu', fiyat: 'Fiyat', hijyen: 'Hijyen', urun: 'Ürün', diger: 'Diğer' };
const SEVERITY_LABELS = { low: 'Düşük', medium: 'Orta', high: 'Yüksek' };
const SEVERITY_CLASSES = { low: 'bg-green-100 text-green-800', medium: 'bg-amber-100 text-amber-800', high: 'bg-red-100 text-red-800' };
const STATUS_LABELS = { pending: 'Bekliyor', reviewing: 'İnceleniyor', resolved: 'Çözüldü', cancelled: 'İptal' };
const STATUS_CLASSES = { pending: 'bg-amber-100 text-amber-800', reviewing: 'bg-blue-100 text-blue-800', resolved: 'bg-green-100 text-green-800', cancelled: 'bg-red-100 text-red-800' };

function Badge({ label, className }) {
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>{label}</span>;
}

function TranscriptView({ transcript }) {
  if (!transcript || transcript.length === 0) {
    return <div className="text-center py-8"><p className="text-sm text-gray-500">Bu görüşme için transcript bulunamadı.</p></div>;
  }
  return (
    <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
      {transcript.map((item, idx) => {
        const isAgent = item.role === 'agent';
        return (
          <div key={idx} className={`flex ${isAgent ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-[80%] ${isAgent ? 'bg-pink-50 border border-pink-100' : 'bg-gray-100'} rounded-xl px-4 py-3`}>
              <p className={`text-[11px] font-semibold mb-1 ${isAgent ? 'text-pink-600' : 'text-gray-500'}`}>
                {isAgent ? 'AI ASİSTAN' : 'MÜŞTERİ'}
              </p>
              <p className="text-sm text-gray-800 whitespace-pre-wrap">{item.content}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ComplaintDetailModal({ complaint, isOpen, onClose }) {
  const [adminNotes, setAdminNotes] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCall, setShowCall] = useState(false);
  const updateComplaint = useUpdateComplaint();

  useEffect(() => {
    if (complaint) {
      setAdminNotes(complaint.admin_notes || '');
      setStatus(complaint.status || 'pending');
      setShowCall(false);
    }
  }, [complaint]);

  const { data: callData, isLoading: callLoading, error: callError, refetch: refetchCall } = useRetellCall(
    showCall && complaint?.retell_call_id ? complaint.retell_call_id : null
  );

  if (!complaint) return null;

  const customer = complaint.customer || {};
  const staff = complaint.staff || {};
  const service = complaint.service || {};

  async function handleSave() {
    setSaving(true);
    try {
      await updateComplaint.mutateAsync({ id: complaint.id, updates: { status, admin_notes: adminNotes } });
      toast.success('Şikayet güncellendi!');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Şikayet Detayı" size="xl">
      <div className="space-y-6">
        <div className="bg-gray-50 rounded-xl p-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <User className="w-4 h-4 text-pink-600" /> Müşteri Bilgileri
          </h4>
          <div className="grid grid-cols-2 gap-4">
            <div><p className="text-xs text-gray-500">Ad Soyad</p><p className="text-sm font-medium text-gray-900">{customer.full_name || '-'}</p></div>
            <div><p className="text-xs text-gray-500">Telefon</p><p className="text-sm font-medium text-gray-900">{formatPhone(customer.phone)}</p></div>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-pink-600" /> Şikayet Bilgileri
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><p className="text-xs text-gray-500">Kategori</p><p className="text-sm font-medium text-gray-900">{CATEGORY_LABELS[complaint.category] || complaint.category || '-'}</p></div>
            <div><p className="text-xs text-gray-500">Önem Seviyesi</p><Badge label={`${complaint.severity === 'high' ? '🔴 ' : complaint.severity === 'medium' ? '🟡 ' : '🟢 '}${SEVERITY_LABELS[complaint.severity] || complaint.severity || '-'}`} className={SEVERITY_CLASSES[complaint.severity] || 'bg-gray-100 text-gray-700'} /></div>
            <div><p className="text-xs text-gray-500">Hizmet</p><p className="text-sm font-medium text-gray-900">{service.name || '-'}</p></div>
            <div><p className="text-xs text-gray-500">Personel</p><p className="text-sm font-medium text-gray-900">{staff.full_name || '-'}</p></div>
            <div className="sm:col-span-2"><p className="text-xs text-gray-500">Şikayet</p><p className="text-sm text-gray-800">{complaint.complaint || '-'}</p></div>
            {complaint.summary && <div className="sm:col-span-2"><p className="text-xs text-gray-500">AI Özeti</p><p className="text-sm text-gray-800">{complaint.summary}</p></div>}
            <div><p className="text-xs text-gray-500">Durum</p><Badge label={STATUS_LABELS[complaint.status] || complaint.status || '-'} className={STATUS_CLASSES[complaint.status] || 'bg-gray-100 text-gray-700'} /></div>
            <div><p className="text-xs text-gray-500">Tarih</p><p className="text-sm font-medium text-gray-900">{formatDateTime(complaint.created_at)}</p></div>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Durum" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="pending">Bekliyor</option>
              <option value="reviewing">İnceleniyor</option>
              <option value="resolved">Çözüldü</option>
              <option value="cancelled">İptal</option>
            </Select>
            <div className="mb-4"><p className="text-sm font-medium text-gray-700 mb-1">Önizleme</p><Badge label={STATUS_LABELS[status] || '-'} className={STATUS_CLASSES[status] || 'bg-gray-100 text-gray-700'} /></div>
          </div>
          <Textarea label="Admin Notu" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Şikayetle ilgili notunuzu buraya yazın..." rows={3} />
        </div>

        <div className="border-t pt-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Phone className="w-4 h-4 text-pink-600" /> Telefon Görüşmesi
          </h4>
          {complaint.retell_call_id ? (
            !showCall ? (
              <Button variant="outline" onClick={() => setShowCall(true)}>
                <MessageSquare className="w-4 h-4" /> Görüşmeyi Gör
              </Button>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-gray-500">Call ID: {complaint.retell_call_id}</p>
                {callLoading && (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600 mx-auto mb-3" />
                    <p className="text-sm text-gray-500">Görüşme yükleniyor...</p>
                  </div>
                )}
                {callError && (
                  <div className="text-center py-8">
                    <p className="text-sm text-red-600 mb-3">Telefon görüşmesi alınamadı.</p>
                    <Button variant="secondary" size="sm" onClick={() => refetchCall()}>Tekrar Dene</Button>
                  </div>
                )}
                {!callLoading && !callError && callData && (
                  <div className="space-y-4">
                    {callData.recording_url && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <p className="text-xs font-medium text-gray-700 mb-2">Ses Kaydını Dinle</p>
                        <audio controls src={callData.recording_url} className="w-full" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-medium text-gray-700 mb-2">Görüşme Transcripti</p>
                      <TranscriptView transcript={callData.transcript} />
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <p className="text-sm text-gray-500">Görüşme kaydı bulunamadı.</p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t pt-4">
          <Button variant="secondary" onClick={onClose}>Kapat</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</Button>
        </div>
      </div>
    </Modal>
  );
}