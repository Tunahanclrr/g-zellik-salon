const statusConfig = {
  // Reservation statuses
  pending: { label: 'Bekliyor', classes: 'bg-amber-100 text-amber-800' },
  confirmed: { label: 'Onaylandı', classes: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Tamamlandı', classes: 'bg-green-100 text-green-800' },
  cancelled: { label: 'İptal Edildi', classes: 'bg-red-100 text-red-800' },
  no_show: { label: 'Gelmedi', classes: 'bg-gray-200 text-gray-700' },
  // Payment statuses
  paid: { label: 'Ödendi', classes: 'bg-green-100 text-green-800' },
  pending_payment: { label: 'Bekliyor', classes: 'bg-amber-100 text-amber-800' },
  failed: { label: 'Başarısız', classes: 'bg-red-100 text-red-800' },
  refunded: { label: 'İade Edildi', classes: 'bg-purple-100 text-purple-800' },
  // Package statuses
  active: { label: 'Aktif', classes: 'bg-green-100 text-green-800' },
  completed_pkg: { label: 'Tamamlandı', classes: 'bg-blue-100 text-blue-800' },
  expired: { label: 'Süresi Doldu', classes: 'bg-gray-200 text-gray-700' },
  cancelled_pkg: { label: 'İptal', classes: 'bg-red-100 text-red-800' },
  // Payment methods
  cash: { label: 'Nakit', classes: 'bg-gray-100 text-gray-700' },
  credit_card: { label: 'Kredi Kartı', classes: 'bg-blue-100 text-blue-800' },
  bank_transfer: { label: 'Havale', classes: 'bg-purple-100 text-purple-800' },
  online: { label: 'Online', classes: 'bg-cyan-100 text-cyan-800' },
  // Sources
  phone: { label: 'Telefon', classes: 'bg-teal-100 text-teal-800' },
  website: { label: 'Web', classes: 'bg-indigo-100 text-indigo-800' },
  walk_in: { label: 'Yürüyerek', classes: 'bg-orange-100 text-orange-800' },
  admin: { label: 'Admin', classes: 'bg-slate-100 text-slate-700' },
};

export default function StatusBadge({ status, type = 'reservation' }) {
  const key = type === 'payment' ? (status === 'pending' ? 'pending_payment' : status) : status;
  const config = statusConfig[key] || { label: status || '-', classes: 'bg-gray-100 text-gray-700' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.classes}`}>
      {config.label}
    </span>
  );
}