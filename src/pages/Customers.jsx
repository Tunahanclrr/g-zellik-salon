import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, User, Phone, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCustomers, useCreateCustomer } from '../hooks/useCustomers';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import { Input, Button, Textarea } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { formatPhone } from '../utils/format';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ full_name: '', phone: '', birth_date: '', notes: '' });
  const [loading, setLoading] = useState(false);

  const { data, isLoading } = useCustomers({ search, page });
  const createCustomer = useCreateCustomer();

  const customers = data?.data || [];
  const totalCount = data?.count || 0;
  const totalPages = Math.ceil(totalCount / 20);

  async function handleCreate() {
    if (!newCustomer.full_name || !newCustomer.phone) {
      toast.error('İsim ve telefon zorunludur.');
      return;
    }
    setLoading(true);
    try {
      await createCustomer.mutateAsync(newCustomer);
      toast.success('Müşteri oluşturuldu!');
      setShowCreateModal(false);
      setNewCustomer({ full_name: '', phone: '', birth_date: '', notes: '' });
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
          <h1 className="text-2xl font-bold text-gray-900">Müşteriler</h1>
          <p className="text-sm text-gray-500 mt-1">{totalCount} müşteri</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4" />
          Yeni Müşteri
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="İsim veya telefon ile ara..."
          className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
        />
      </div>

      {/* Customer list */}
      {isLoading ? (
        <TableSkeleton rows={8} cols={4} />
      ) : customers.length === 0 ? (
        <EmptyState message="Müşteri bulunmuyor." icon={User} />
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Müşteri</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Telefon</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Doğum Tarihi</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notlar</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <Link
                        to={`/customers/${customer.id}`}
                        className="flex items-center gap-3"
                      >
                        <div className="p-2 bg-pink-100 rounded-full">
                          <User className="w-4 h-4 text-pink-600" />
                        </div>
                        <span className="text-sm font-medium text-gray-900 hover:text-pink-600">
                          {customer.full_name}
                        </span>
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        {formatPhone(customer.phone)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-700">
                        {customer.birth_date ? new Date(customer.birth_date).toLocaleDateString('tr-TR') : '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-500 line-clamp-1">{customer.notes || '-'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                Sayfa {page} / {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create modal */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Yeni Müşteri">
        <Input
          label="Ad Soyad *"
          value={newCustomer.full_name}
          onChange={(e) => setNewCustomer({ ...newCustomer, full_name: e.target.value })}
          placeholder="Müşteri adı"
        />
        <Input
          label="Telefon *"
          value={newCustomer.phone}
          onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
          placeholder="05XX XXX XX XX"
        />
        <Input
          label="Doğum Tarihi"
          type="date"
          value={newCustomer.birth_date}
          onChange={(e) => setNewCustomer({ ...newCustomer, birth_date: e.target.value })}
        />
        <Textarea
          label="Notlar"
          value={newCustomer.notes}
          onChange={(e) => setNewCustomer({ ...newCustomer, notes: e.target.value })}
          placeholder="Alerji, cilt tipi vb."
          rows={3}
        />
        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
            Vazgeç
          </Button>
          <Button onClick={handleCreate} disabled={loading}>
            {loading ? 'Oluşturuluyor...' : 'Müşteri Oluştur'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}