import { useState, useEffect } from 'react';
import { Building2, Lock, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSalonSettings, useUpdateSalonSettings } from '../hooks/useSettings';
import { Input, Button, Textarea } from '../components/ui/FormInputs';
import { getErrorMessage } from '../utils/errors';
import { supabase } from '../lib/supabaseClient';
import PushNotificationSettings from '../components/PushNotificationSettings';

const DAYS = [
  { value: 'monday', label: 'Pazartesi' },
  { value: 'tuesday', label: 'Salı' },
  { value: 'wednesday', label: 'Çarşamba' },
  { value: 'thursday', label: 'Perşembe' },
  { value: 'friday', label: 'Cuma' },
  { value: 'saturday', label: 'Cumartesi' },
  { value: 'sunday', label: 'Pazar' },
];

export default function Settings() {
  const { data: settings, isLoading } = useSalonSettings();
  const updateSettings = useUpdateSalonSettings();
  const [form, setForm] = useState(null);
  const [workingDays, setWorkingDays] = useState([]);
  const [saving, setSaving] = useState(false);

  // Password change
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (settings && !form) {
      setForm({
        salon_name: settings.salon_name || '',
        phone: settings.phone || '',
        address: settings.address || '',
        opening_time: settings.opening_time || '09:00',
        closing_time: settings.closing_time || '20:00',
      });
      setWorkingDays(settings.working_days || []);
    }
  }, [settings]);

  if (isLoading) {
    return <div className="animate-pulse space-y-4"><div className="h-8 bg-gray-200 rounded w-48" /><div className="h-64 bg-gray-100 rounded-xl" /></div>;
  }

  function toggleDay(day) {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSaveSettings() {
    if (!form?.salon_name) {
      toast.error('Salon adı zorunludur.');
      return;
    }
    setSaving(true);
    try {
      await updateSettings.mutateAsync({
        id: settings.id,
        ...form,
        working_days: workingDays,
      });
      toast.success('Ayarlar kaydedildi!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Şifreler eşleşmiyor.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success('Şifre güncellendi!');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Ayarlar</h1>
        <p className="text-sm text-gray-500 mt-1">Salon bilgileri ve hesap ayarları</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Salon settings */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-6">
            <Building2 className="w-5 h-5 text-pink-600" />
            Salon Bilgileri
          </h2>
          {form && (
            <div>
              <Input
                label="Salon Adı *"
                value={form.salon_name}
                onChange={(e) => setForm({ ...form, salon_name: e.target.value })}
              />
              <Input
                label="Telefon"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Textarea
                label="Adres"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                rows={2}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Açılış Saati"
                  type="time"
                  value={form.opening_time}
                  onChange={(e) => setForm({ ...form, opening_time: e.target.value })}
                />
                <Input
                  label="Kapanış Saati"
                  type="time"
                  value={form.closing_time}
                  onChange={(e) => setForm({ ...form, closing_time: e.target.value })}
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Çalışma Günleri</label>
                <div className="grid grid-cols-2 gap-2">
                  {DAYS.map((day) => (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        workingDays.includes(day.value)
                          ? 'bg-pink-600 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {day.label}
                    </button>
                  ))}
                </div>
              </div>
              <Button onClick={handleSaveSettings} disabled={saving}>
                <Save className="w-4 h-4" />
                {saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
              </Button>
            </div>
          )}
        </div>

        {/* Password change */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-6">
            <Lock className="w-5 h-5 text-pink-600" />
            Şifre Değiştir
          </h2>
          <form onSubmit={handleChangePassword}>
            <Input
              label="Yeni Şifre"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="En az 6 karakter"
            />
            <Input
              label="Yeni Şifre Tekrar"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Şifrenizi tekrar girin"
            />
            <Button type="submit" disabled={changingPassword}>
              {changingPassword ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
            </Button>
          </form>
        </div>
      </div>

      <PushNotificationSettings />

    </div>
  );
}
