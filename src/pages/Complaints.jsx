import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Search, Eye, RefreshCw, Plus } from 'lucide-react';
import { useComplaints, useComplaintSummary, useComplaintsRealtime } from '../hooks/useComplaints';
import ComplaintDetailModal from '../components/ComplaintDetailModal';
import CreateComplaintModal from '../components/CreateComplaintModal';
import { TableSkeleton, CardSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import { Button } from '../components/ui/FormInputs';
import { formatDateTime, formatPhone } from '../utils/format';

const CATEGORY_LABELS = { hizmet_kalitesi: 'Hizmet Kalitesi', personel: 'Personel', randevu: 'Randevu', fiyat: 'Fiyat', hijyen: 'Hijyen', urun: 'Ürün', diger: 'Diğer' };
const SEVERITY_LABELS = { low: 'Düşük', medium: 'Orta', high: 'Yüksek' };
const SEVERITY_CLASSES = { low: 'bg-green-100 text-green-800', medium: 'bg-amber-100 text-amber-800', high: 'bg-red-100 text-red-800' };
const STATUS_LABELS = { pending: 'Bekliyor', reviewing: 'İnceleniyor', resolved: 'Çözüldü', cancelled: 'İptal' };
const STATUS_CLASSES = { pending: 'bg-amber-100 text-amber-800', reviewing: 'bg-blue-100 text-blue-800', resolved: 'bg-green-100 text-green-800', cancelled: 'bg-red-100 text-red-800' };

function Badge({ label, className }) {
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>{label}</span>;
}

export default function Complaints() {
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [error, setError] = useState(null);

  const { data: complaints = [], isLoading, isFetching, error: queryError, refetch } = useComplaints({
    status: statusFilter || undefined,
    severity: severityFilter || undefined,
    category: categoryFilter || undefined,
    dateFrom: dateFilter || undefined,
    search: debouncedSearch || undefined,
  });

  const { data: summary = {} } = useComplaintSummary();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (queryError) {
      console.error('Complaints query error:', queryError);
      setError('Şikayetler yüklenirken bir sorun oluştu.');
    } else {
      setError(null);
    }
  }, [queryError]);

  useComplaintsRealtime((newComplaint) => {
    toast.success('Yeni müşteri şikayeti geldi.');
  });

  function openDetail(complaint) {
    setSelectedComplaint(complaint);
    setModalOpen(true);
  }

  function clearFilters() {
    setStatusFilter('');
    setSeverityFilter('');
    setCategoryFilter('');
    setDateFilter('');
    setSearch('');
    setDebouncedSearch('');
  }

  const summaryCards = [
    { label: 'Toplam Şikayet', value: summary.total || 0, color: 'text-gray-900' },
    { label: 'Bekleyen', value: summary.pending || 0, color: 'text-amber-600' },
    { label: 'İncelenen', value: summary.reviewing || 0, color: 'text-blue-600' },
    { label: 'Çözülen', value: summary.resolved || 0, color: 'text-green-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => setCreateModalOpen(true)}>
          <Plus className="w-4 h-4" />
          Manuel Şikâyet Ekle
        </Button>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Müşteri Şikayetleri</h1>
        <p className="text-sm text-gray-500 mt-1">{complaints.length} şikayet</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {summaryCards.map((card) => (
            <div key={card.label} className="bg-white rounded-xl p-6 shadow-sm">
              <p className="text-sm text-gray-500">{card.label}</p>
              <p className={`text-2xl font-bold mt-1 ${card.color}`}>{card.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Müşteri adı veya telefon ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors border-gray-300"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors border-gray-300 w-40"
          >
            <option value="">Tüm Durumlar</option>
            <option value="pending">Bekliyor</option>
            <option value="reviewing">İnceleniyor</option>
            <option value="resolved">Çözüldü</option>
            <option value="cancelled">İptal</option>
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors border-gray-300 w-40"
          >
            <option value="">Tüm Önemler</option>
            <option value="high">Yüksek</option>
            <option value="medium">Orta</option>
            <option value="low">Düşük</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors border-gray-300 w-44"
          >
            <option value="">Tüm Kategoriler</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors border-gray-300 w-40"
          />
          <button type="button" onClick={clearFilters} className="px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
            Tümünü Göster
          </button>
          <button type="button" onClick={() => refetch()} disabled={isFetching} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-pink-700 hover:bg-pink-50 rounded-lg transition-colors disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            Yenile
          </button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} cols={10} />
      ) : complaints.length === 0 ? (
        <EmptyState message="Henüz müşteri şikayeti bulunmuyor." icon={AlertTriangle} />
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Müşteri</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Telefon</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hizmet</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Personel</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Kategori</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Önem</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Şikayet Özeti</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Durum</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tarih</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">İşlem</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {complaints.map((complaint) => (
                  <tr key={complaint.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => openDetail(complaint)}>
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-gray-900">{complaint.customer?.full_name || '-'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-gray-700">{formatPhone(complaint.customer?.phone)}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{complaint.service?.name || '-'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{complaint.staff?.full_name || '-'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{CATEGORY_LABELS[complaint.category] || complaint.category || '-'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        label={`${complaint.severity === 'high' ? '🔴 ' : complaint.severity === 'medium' ? '🟡 ' : '🟢 '}${SEVERITY_LABELS[complaint.severity] || complaint.severity || '-'}`}
                        className={SEVERITY_CLASSES[complaint.severity] || 'bg-gray-100 text-gray-700'}
                      />
                    </td>
                    <td className="px-6 py-4 max-w-xs">
                      <p className="text-sm text-gray-700 truncate">{complaint.complaint || '-'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <Badge label={STATUS_LABELS[complaint.status] || complaint.status || '-'} className={STATUS_CLASSES[complaint.status] || 'bg-gray-100 text-gray-700'} />
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">{formatDateTime(complaint.created_at)}</span>
                    </td>
                    <td className="px-6 py-4">
                      <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); openDetail(complaint); }}>
                        <Eye className="w-3 h-3" />
                        Detay
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ComplaintDetailModal
        complaint={selectedComplaint}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
      />
      <CreateComplaintModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </div>
  );
}
