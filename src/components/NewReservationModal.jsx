import { useState, useEffect } from 'react';
import { Search, Plus, X, UserPlus, Package as PackageIcon, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from './ui/Modal';
import { Input, Select, Button, Textarea } from './ui/FormInputs';
import { useSearchCustomers, useCreateCustomer, useCustomerPackages } from '../hooks/useCustomers';
import { useStaff } from '../hooks/useStaff';
import { useServices } from '../hooks/useServices';
import { useCreateReservation, useStaffAvailability } from '../hooks/useReservations';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency } from '../utils/format';

export default function NewReservationModal({ isOpen, onClose }) {
  const [step, setStep] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ full_name: '', phone: '', birth_date: '', notes: '' });
  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('');
  const [selectedServices, setSelectedServices] = useState([]);
  const [packageUsage, setPackageUsage] = useState({});
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState('admin');
  const [loading, setLoading] = useState(false);

  const searchCustomers = useSearchCustomers();
  const createCustomer = useCreateCustomer();
  const createReservation = useCreateReservation();
  const { data: staffList = [] } = useStaff({ isActive: true });
  const { data: services = [] } = useServices();
  const { data: customerPackages = [] } = useCustomerPackages(selectedCustomer?.id);
  const { data: availability = [] } = useStaffAvailability({ staffId, date });

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setSearchTerm('');
      setSearchResults([]);
      setSelectedCustomer(null);
      setShowNewCustomer(false);
      setNewCustomer({ full_name: '', phone: '', birth_date: '', notes: '' });
      setStaffId('');
      setDate(new Date().toISOString().split('T')[0]);
      setTime('');
      setSelectedServices([]);
      setPackageUsage({});
      setNotes('');
      setSource('admin');
    }
  }, [isOpen]);

  async function handleSearch(e) {
    const term = e.target.value;
    setSearchTerm(term);
    if (term.trim().length >= 2) {
      const results = await searchCustomers.mutateAsync(term);
      setSearchResults(results || []);
    } else {
      setSearchResults([]);
    }
  }

  async function handleCreateCustomer() {
    if (!newCustomer.full_name || !newCustomer.phone) {
      toast.error('İsim ve telefon zorunludur.');
      return;
    }
    try {
      const customer = await createCustomer.mutateAsync(newCustomer);
      setSelectedCustomer(customer);
      setShowNewCustomer(false);
      setStep(2);
      toast.success('Müşteri oluşturuldu!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  function handleSelectCustomer(customer) {
    setSelectedCustomer(customer);
    setSearchResults([]);
    setSearchTerm('');
    setStep(2);
  }

  function handleAddService(serviceId) {
    const service = services.find((s) => s.id === serviceId);
    if (!service) return;
    if (selectedServices.some((s) => s.service_id === serviceId)) {
      toast.error('Bu hizmet zaten eklendi.');
      return;
    }
    setSelectedServices([...selectedServices, {
      service_id: service.id,
      name: service.name,
      price: service.price,
      duration_minutes: service.duration_minutes,
    }]);
  }

  function handleRemoveService(serviceId) {
    setSelectedServices(selectedServices.filter((s) => s.service_id !== serviceId));
    const newPackageUsage = { ...packageUsage };
    delete newPackageUsage[serviceId];
    setPackageUsage(newPackageUsage);
  }

  function handlePackageToggle(serviceId, customerPackageId) {
    setPackageUsage((prev) => {
      const next = { ...prev };
      if (next[serviceId] === customerPackageId) {
        delete next[serviceId];
      } else {
        next[serviceId] = customerPackageId;
      }
      return next;
    });
  }

  const totalDuration = selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0);
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
  const bookingDurationMinutes = Math.max(totalDuration, 30);

  // Generate available time slots (09:00 - 20:00, 30 min intervals)
  const timeSlots = [];
  for (let h = 9; h < 20; h++) {
    for (let m = 0; m < 60; m += 30) {
      timeSlots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }

  function isSlotBusy(slot) {
    const slotStart = new Date(`${date}T${slot}:00+03:00`);
    const slotEnd = new Date(slotStart.getTime() + bookingDurationMinutes * 60 * 1000);
    return availability.some((res) => {
      const resStart = new Date(res.start_at);
      const resEnd = new Date(res.end_at);
      return slotStart < resEnd && slotEnd > resStart;
    });
  }

  function isPastSlot(slot) {
    return new Date(`${date}T${slot}:00+03:00`) <= new Date();
  }

  function isOutsideWorkingHours(slot) {
    const slotStart = new Date(`${date}T${slot}:00+03:00`);
    const slotEnd = new Date(slotStart.getTime() + bookingDurationMinutes * 60 * 1000);
    const closingTime = new Date(`${date}T20:00:00+03:00`);
    return slotEnd > closingTime;
  }

  function isSlotUnavailable(slot) {
    return isPastSlot(slot) || isOutsideWorkingHours(slot) || isSlotBusy(slot);
  }

  // A service change can make a previously selected slot overlap another
  // reservation. Never leave an invalid time selected in that case.
  useEffect(() => {
    if (time && isSlotUnavailable(time)) {
      setTime('');
    }
  }, [time, date, availability, bookingDurationMinutes]);

  async function handleSubmit() {
    if (!selectedCustomer) {
      toast.error('Müşteri seçin.');
      return;
    }
    if (!staffId) {
      toast.error('Personel seçin.');
      return;
    }
    if (!date || !time) {
      toast.error('Tarih ve saat seçin.');
      return;
    }
    if (selectedServices.length === 0) {
      toast.error('En az bir hizmet seçin.');
      return;
    }

    setLoading(true);
    try {
      const startAt = new Date(`${date}T${time}:00+03:00`).toISOString();
      const totalDurationMinutes = selectedServices.reduce(
        (total, service) => total + Number(service.duration_minutes || 0),
        0
      );
      const totalPrice = selectedServices.reduce(
        (total, service) => total + Number(service.price || 0),
        0
      );
      const endAt = new Date(
        new Date(startAt).getTime() + Math.max(totalDurationMinutes, 1) * 60 * 1000
      ).toISOString();

      // Determine which services use package sessions
      const packageSessionServiceIds = Object.keys(packageUsage);
      const packageSession = packageSessionServiceIds.length > 0
        ? { customer_package_id: packageUsage[packageSessionServiceIds[0]] }
        : null;

      await createReservation.mutateAsync({
        reservation: {
          customer_id: selectedCustomer.id,
          staff_id: staffId,
          start_at: startAt,
          end_at: endAt,
          total_price: totalPrice,
          reservation_status: 'confirmed',
          source,
          notes: notes || null,
        },
        services: selectedServices.map((s) => ({
          service_id: s.service_id,
          price: s.price,
          duration_minutes: s.duration_minutes,
        })),
        packageSession,
      });

      toast.success('Randevu oluşturuldu!');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Yeni Randevu" size="xl">
      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step >= s ? 'bg-pink-600 text-white' : 'bg-gray-200 text-gray-500'
            }`}>
              {step > s ? <CheckCircle2 className="w-4 h-4" /> : s}
            </div>
            {s < 3 && <div className={`w-12 h-0.5 ${step > s ? 'bg-pink-600' : 'bg-gray-200'}`} />}
          </div>
        ))}
      </div>

      {/* Step 1: Customer selection */}
      {step === 1 && (
        <div>
          {!showNewCustomer ? (
            <>
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={handleSearch}
                  placeholder="Müşteri ara (isim veya telefon)..."
                  className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-2 mb-4">
                  {searchResults.map((customer) => (
                    <button
                      key={customer.id}
                      onClick={() => handleSelectCustomer(customer)}
                      className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-pink-50 transition-colors"
                    >
                      <div>
                        <p className="text-sm font-medium text-gray-900">{customer.full_name}</p>
                        <p className="text-xs text-gray-500">{customer.phone}</p>
                      </div>
                      <Plus className="w-4 h-4 text-pink-600" />
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => setShowNewCustomer(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-600 hover:border-pink-400 hover:text-pink-600 transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                Yeni Müşteri Oluştur
              </button>
            </>
          ) : (
            <div>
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
                rows={2}
              />
              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setShowNewCustomer(false)}>
                  Geri
                </Button>
                <Button onClick={handleCreateCustomer} disabled={loading}>
                  Müşteri Oluştur
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Staff, date, time, services */}
      {step === 2 && (
        <div>
          <div className="mb-4 p-3 bg-pink-50 rounded-lg flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">{selectedCustomer?.full_name}</p>
              <p className="text-xs text-gray-500">{selectedCustomer?.phone}</p>
            </div>
            <button
              onClick={() => setStep(1)}
              className="text-xs text-pink-600 hover:text-pink-700"
            >
              Değiştir
            </button>
          </div>

          {/* Customer packages info */}
          {customerPackages.length > 0 && (
            <div className="mb-4 p-3 bg-green-50 rounded-lg">
              <p className="text-xs font-medium text-green-800 mb-2 flex items-center gap-1">
                <PackageIcon className="w-3.5 h-3.5" />
                Bu müşterinin aktif paketleri
              </p>
              <div className="space-y-1">
                {customerPackages
                  .filter((p) => p.status === 'active' && p.sessions_remaining > 0)
                  .map((pkg) => (
                    <p key={pkg.id} className="text-xs text-green-700">
                      {pkg.package_name}: {pkg.sessions_remaining} seans hakkı
                    </p>
                  ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Personel *" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
              <option value="">Personel seçin</option>
              {staffList.map((staff) => (
                <option key={staff.id} value={staff.id}>{staff.full_name}</option>
              ))}
            </Select>
            <Input
              label="Tarih *"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {/* Time slots */}
          {staffId && date && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Saat *</label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {timeSlots.map((slot) => {
                  const busy = isSlotBusy(slot);
                  const past = isPastSlot(slot);
                  const outsideHours = isOutsideWorkingHours(slot);
                  const unavailable = busy || past || outsideHours;
                  const selected = time === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={unavailable}
                      onClick={() => setTime(slot)}
                      title={busy ? 'Bu zaman aralığında randevu var' : past ? 'Geçmiş saat' : outsideHours ? 'Hizmet kapanış saatini aşıyor' : undefined}
                      className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                        selected
                          ? 'bg-pink-600 text-white'
                          : busy || outsideHours
                          ? 'bg-red-100 text-red-600 cursor-not-allowed'
                          : past
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-gray-100 text-gray-700 hover:bg-pink-50 hover:text-pink-700'
                      }`}
                    >
                      {busy || outsideHours ? `${slot} Dolu` : slot}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Services */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Hizmetler *</label>
            <div className="space-y-2">
              {selectedServices.map((service) => {
                const matchingPackage = customerPackages.find(
                  (p) => p.status === 'active' && p.sessions_remaining > 0 && p.service_id === service.service_id
                );
                return (
                  <div key={service.service_id} className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{service.name}</p>
                        <p className="text-xs text-gray-500">
                          {service.duration_minutes} dk • {formatCurrency(service.price)}
                        </p>
                      </div>
                      <button
                        onClick={() => handleRemoveService(service.service_id)}
                        className="p-1 text-gray-400 hover:text-red-500"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {matchingPackage && (
                      <div className="mt-2">
                        <button
                          onClick={() => handlePackageToggle(service.service_id, matchingPackage.id)}
                          className={`flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg transition-colors ${
                            packageUsage[service.service_id] === matchingPackage.id
                              ? 'bg-green-600 text-white'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {packageUsage[service.service_id] === matchingPackage.id
                            ? 'Paketten düşülecek'
                            : `Paketten düş (${matchingPackage.sessions_remaining} seans kaldı)`}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <Select
              label="Hizmet Ekle"
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  handleAddService(e.target.value);
                  e.target.value = '';
                }
              }}
            >
              <option value="">Hizmet seçin...</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name} ({service.duration_minutes} dk - {formatCurrency(service.price)})
                </option>
              ))}
            </Select>
          </div>

          {/* Summary */}
          <div className="p-3 bg-gray-50 rounded-lg mb-4">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Toplam Süre</span>
              <span className="font-medium text-gray-900">{totalDuration} dk</span>
            </div>
            <div className="flex justify-between text-sm mt-1">
              <span className="text-gray-600">Toplam Tutar</span>
              <span className="font-medium text-gray-900">{formatCurrency(totalPrice)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Kaynak" value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="admin">Admin</option>
              <option value="phone">Telefon</option>
              <option value="website">Web</option>
              <option value="walk_in">Yürüyerek</option>
            </Select>
            <Textarea
              label="Notlar"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Randevu notları"
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Geri
            </Button>
            <Button onClick={handleSubmit} disabled={loading}>
              {loading ? 'Oluşturuluyor...' : 'Randevu Oluştur'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
