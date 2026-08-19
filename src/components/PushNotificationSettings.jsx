import { useState } from 'react';
import { Bell, BellOff, Smartphone, CheckCircle2, XCircle, Loader2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabaseClient';
import { usePushSubscription } from '../hooks/usePushNotifications';
import { getErrorMessage } from '../utils/errors';

export default function PushNotificationSettings() {
  const {
    isSupported,
    permission,
    swReady,
    subscription,
    loadingSubscription,
    subscribe,
    unsubscribe,
    reset,
    isSubscribing,
    isUnsubscribing,
    isResetting,
  } = usePushSubscription();

  const [testing, setTesting] = useState(false);
  const [error, setError] = useState(null);

  const isEnabled = !!subscription && permission === 'granted';

  async function handleToggle() {
    setError(null);
    try {
      if (isEnabled) {
        await unsubscribe();
        toast.success('Bildirimler kapatıldı.');
      } else {
        await subscribe();
        toast.success('Bildirimler açıldı! Artık uygulama kapalıyken bile bildirim alacaksınız.');
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      toast.error(msg);
    }
  }

  async function handleRetry() {
    setError(null);
    try {
      await reset();
      toast.success('Eski abonelik tamamen temizlendi. Sayfa yenileniyor...');
      window.location.reload();
    } catch (err) {
      toast.error('Önbellek temizlenemedi. Lütfen tarayıcı ayarlarından site verilerini temizleyin.');
    }
  }

  async function handleTest() {
    setTesting(true);
    try {
      // Use the same sender as production notifications.
      const { data, error } = await supabase.functions.invoke('rapid-function', {
        body: {
          title: 'Test Bildirimi',
          body: 'Bu bir test bildirimidir. Bildirim sistemi çalışıyor! 🎉',
          url: '/',
        },
      });
      if (error) throw error;
      if (!data || data.sent < 1) {
        if (data?.deleted > 0) {
          throw new Error('Tarayıcıdaki push aboneliği artık geçersizdi ve silindi. Sayfayı yenileyip “Bildirimleri Aç” ile yeniden abone olun.');
        }
        if (data?.failed > 0) {
          const detail = data.failureCodes?.join(', ') || 'bilinmeyen gönderim hatası';
          throw new Error(`Push servisi bildirimi reddetti (${detail}). Edge Function’daki VAPID_PUBLIC_KEY ve VAPID_PRIVATE_KEY aynı anahtar çiftinden olmalı.`);
        }
        throw new Error(
          data?.message || 'Aktif bir push aboneliği bulunamadı. “Bildirimleri Aç” ile cihazı yeniden abone edin.'
        );
      }
      toast.success('Test bildirimi gönderildi!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setTesting(false);
    }
  }

  if (!isSupported) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
          <Bell className="w-5 h-5 text-pink-600" />
          Bildirimler
        </h2>
        <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
          <XCircle className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-700">Tarayıcı desteklenmiyor</p>
            <p className="text-xs text-gray-500 mt-1">
              Bu tarayıcı push bildirimlerini desteklemiyor. Chrome, Edge veya Firefox kullanmanız önerilir.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
        <Bell className="w-5 h-5 text-pink-600" />
        Bildirimler
      </h2>

      {loadingSubscription ? (
        <div className="flex items-center gap-2 text-sm text-gray-500 py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          Bildirim durumu kontrol ediliyor...
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status */}
          <div className={`flex items-start gap-3 p-4 rounded-lg ${
            isEnabled ? 'bg-green-50' : 'bg-gray-50'
          }`}>
            {isEnabled ? (
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            ) : (
              <BellOff className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-sm font-medium text-gray-900">
                {isEnabled ? 'Bildirimler açık' : 'Bildirimler kapalı'}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {isEnabled
                  ? 'Yeni randevu, iptal, güncelleme ve şikâyet bildirimlerini uygulama kapalıyken bile alacaksınız.'
                  : 'Bildirimleri açtığınızda randevu ve şikâyet olayları hakkında anında bilgilendirileceksiniz.'}
              </p>
            </div>
          </div>

          {/* Toggle button */}
          <button
            onClick={handleToggle}
            disabled={isSubscribing || isUnsubscribing || !swReady}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              isEnabled
                ? 'bg-red-50 text-red-600 hover:bg-red-100'
                : 'bg-pink-600 text-white hover:bg-pink-700'
            }`}
          >
            {isSubscribing || isUnsubscribing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isEnabled ? (
              <BellOff className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
            {isSubscribing ? 'Açılıyor...' : isUnsubscribing ? 'Kapatılıyor...' : isEnabled ? 'Bildirimleri Kapat' : 'Bildirimleri Aç'}
          </button>

          {/* Test button */}
          {isEnabled && (
            <button
              onClick={handleTest}
              disabled={testing}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Smartphone className="w-4 h-4" />
              )}
              {testing ? 'Gönderiliyor...' : 'Test Bildirimi Gönder'}
            </button>
          )}

          {/* Error message */}
          {error && (
            <div className="p-4 bg-red-50 rounded-lg">
              <p className="text-sm font-medium text-red-700">Bildirim açılamadı</p>
              <p className="text-xs text-red-600 mt-1 mb-3">{error}</p>
              <button
                onClick={handleRetry}
                disabled={isResetting}
                className="flex items-center gap-2 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-xs font-medium hover:bg-red-200 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
                {isResetting ? 'Temizleniyor...' : 'Eski aboneliği temizle ve yeniden dene'}
              </button>
            </div>
          )}

          {/* Permission status */}
          {permission === 'denied' && (
            <p className="text-xs text-red-600">
              Bildirim izni reddedildi. Tarayıcı ayarlarından izni tekrar vermeniz gerekiyor.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
