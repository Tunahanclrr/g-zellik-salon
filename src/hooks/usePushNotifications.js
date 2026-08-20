import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';

// VAPID public key - replace with your own from Supabase Edge Function env
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

export function usePushSubscription() {
  const queryClient = useQueryClient();
  const [isSupported] = useState(() => {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  });
  const [permission, setPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );
  const [swReady, setSwReady] = useState(false);
  const [isSecureContext] = useState(() => {
    return window.isSecureContext || ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  });

  // Check if user has an active push subscription
  const { data: subscription = null, isLoading: loadingSubscription } = useQuery({
    queryKey: ['pushSubscription'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // A database row alone does not mean this browser can receive pushes.
      // Browser data may have been cleared while the server row remained.
      const registration = await navigator.serviceWorker.ready;
      const browserSubscription = await registration.pushManager.getSubscription();
      if (!browserSubscription) return null;

      const { data, error } = await supabase
        .from('push_subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .eq('endpoint', browserSubscription.endpoint)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: isSupported,
  });

  // Register service worker on mount (once)
  useEffect(() => {
    if (!isSupported) return;

    let cancelled = false;
    let retryCount = 0;
    let timeoutId;

    async function registerSW() {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js?v=3', { updateViaCache: 'none' });
        await reg.update();
        await navigator.serviceWorker.ready;
        if (!cancelled) setSwReady(true);
      } catch (err) {
        console.error('Service worker registration failed:', err);
      }
    }

    registerSW();

    // Safety timeout: if SW doesn't become ready in 10s, retry up to 3 times
    function scheduleRetry() {
      if (cancelled) return;
      if (retryCount >= 3) return;
      retryCount++;
      timeoutId = setTimeout(() => {
        console.warn(`Service worker did not become ready (attempt ${retryCount}/3), retrying...`);
        registerSW();
        scheduleRetry();
      }, 10000);
    }
    scheduleRetry();

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupported]);

  // Keep permission state in sync
  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    setPermission(Notification.permission);
  }, []);

  // Subscribe to push notifications
  const subscribe = useMutation({
    mutationFn: async () => {
      if (!isSupported) {
        throw new Error('Bu tarayıcı push bildirimlerini desteklemiyor. Chrome, Edge veya Firefox kullanın.');
      }
      if (!isSecureContext) {
        throw new Error('Push bildirimleri güvenli bağlam (HTTPS veya localhost) gerektirir.');
      }
      if (!VAPID_PUBLIC_KEY) {
        throw new Error('VAPID anahtarı tanımlı değil. Lütfen VITE_VAPID_PUBLIC_KEY değişkenini ayarlayıp sunucuyu yeniden başlatın.');
      }

      const applicationServerKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);

      // Request permission
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        throw new Error('Bildirim izni verilmedi. Tarayıcı ayarlarından izni kabul etmelisiniz.');
      }

      // Get service worker registration
      const registration = await navigator.serviceWorker.ready;

      // Check for any existing browser subscription. A subscription is tied to
      // the VAPID public key that created it, so it cannot be reused after a
      // key rotation.
      let pushSubscription = await registration.pushManager.getSubscription();

      // IMPORTANT FIX: Don't blindly unsubscribe existing subscriptions.
      // Chrome throws "Registration failed - push service error" when you
      // unsubscribe and immediately re-subscribe. Instead, reuse the existing
      // subscription if it's still valid.
      if (pushSubscription) {
        try {
          // Verify the existing subscription is still valid by checking
          // if it has the required keys
          const p256dh = pushSubscription.getKey('p256dh');
          const auth = pushSubscription.getKey('auth');

          if (p256dh && auth && subscriptionUsesKey(pushSubscription, applicationServerKey)) {
            // Existing subscription is valid and belongs to the active VAPID key.
            console.log('Reusing existing push subscription');
          } else {
            // An old VAPID key or an incomplete subscription cannot receive
            // notifications signed with the current key pair.
            console.warn('Existing push subscription is stale, removing...');
            await pushSubscription.unsubscribe();
            pushSubscription = null;
          }
        } catch (err) {
          console.warn('Failed to validate existing subscription:', err);
          // If we can't validate, try to unsubscribe and create fresh
          try {
            await pushSubscription.unsubscribe();
          } catch (e) {
            // Ignore unsubscribe errors
          }
          pushSubscription = null;
        }
      }

      // Create new subscription only if we don't have a valid one
      if (!pushSubscription) {
        try {
          pushSubscription = await createPushSubscription(registration, applicationServerKey);
        } catch (err) {
          console.error('Push subscription error details:', err);
          // A second AbortError after the stale local state has been cleared
          // means Chromium cannot reach its operating-system push service.
          if (err.name === 'AbortError' || err.code === 20) {
            throw new Error('Tarayıcıdaki eski push kaydı temizlenip yeniden denendi; ancak bilgisayarın push servisi hâlâ bağlantıyı reddediyor. Chrome/Edge güncel olmalı, Windows tarih-saat otomatik olmalı ve güvenlik duvarı veya VPN Google/Microsoft push servislerini engellememeli. Tarayıcıyı tamamen kapatıp açtıktan sonra tekrar deneyin.');
          }
          if (err.code === 21) {
            throw new Error('Abonelik oluşturulamadı. VAPID anahtarınızı kontrol edin.');
          }
          if (err.name === 'InvalidStateError') {
            throw new Error('Eski bir abonelik engelliyor. Lütfen site verilerini temizleyip tekrar deneyin.');
          }
          if (err.name === 'NotAllowedError') {
            throw new Error('Bildirim izni reddedildi. Tarayıcı ayarlarından izin verin.');
          }
          if (err.name === 'NotSupportedError') {
            throw new Error('Bu tarayıcı push bildirimlerini desteklemiyor.');
          }
          // "Registration failed - push service error" - this happens when
          // Chrome's push service is temporarily unavailable or the
          // subscription was recently removed. Wait and retry.
          if (err.message && err.message.includes('Registration failed')) {
            throw new Error('Push servisi geçici olarak kullanılamıyor. Lütfen birkaç saniye bekleyip tekrar deneyin.');
          }
          throw new Error(`Push servisine kayıt olunamadı: ${err.message || 'Bilinmeyen hata'}`);
        }
      }

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Oturum bulunamadı. Lütfen tekrar giriş yapın.');

      // Store subscription in Supabase
      const { data, error } = await supabase
        .from('push_subscriptions')
        .upsert({
          user_id: user.id,
          endpoint: pushSubscription.endpoint,
          p256dh: arrayBufferToBase64(pushSubscription.getKey('p256dh')),
          auth: arrayBufferToBase64(pushSubscription.getKey('auth')),
          user_agent: navigator.userAgent,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'endpoint' })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pushSubscription'] });
    },
  });

  // Unsubscribe from push notifications
  const unsubscribe = useMutation({
    mutationFn: async () => {
      if (!isSupported) return;

      // Remove from browser
      try {
        const registration = await navigator.serviceWorker.ready;
        const pushSubscription = await registration.pushManager.getSubscription();
        if (pushSubscription) {
          await pushSubscription.unsubscribe();
        }
      } catch (err) {
        console.warn('Failed to unsubscribe from browser:', err);
      }

      // Remove from Supabase
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('push_subscriptions')
          .delete()
          .eq('user_id', user.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pushSubscription'] });
    },
  });

  // Fully remove stale push state. This is intentionally separate from the
  // normal toggle: it clears every worker registration, browser subscription,
  // cache and this user's database records before the page reloads.
  const reset = useMutation({
    mutationFn: async () => {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map(async (registration) => {
          const browserSubscription = await registration.pushManager.getSubscription();
          if (browserSubscription) {
            try {
              await browserSubscription.unsubscribe();
            } catch (error) {
              console.warn('Stale browser push subscription could not be removed:', error);
            }
          }
          await registration.unregister();
        }));
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('push_subscriptions')
          .delete()
          .eq('user_id', user.id);
        if (error) throw error;
      }

      if ('caches' in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map((cacheName) => window.caches.delete(cacheName)));
      }
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['pushSubscription'] });
    },
  });

  return {
    isSupported,
    permission,
    swReady,
    subscription,
    loadingSubscription,
    subscribe: subscribe.mutateAsync,
    unsubscribe: unsubscribe.mutateAsync,
    reset: reset.mutateAsync,
    isSubscribing: subscribe.isPending,
    isUnsubscribing: unsubscribe.isPending,
    isResetting: reset.isPending,
  };
}

// Helper: Convert base64 string to Uint8Array (for VAPID key)
function urlBase64ToUint8Array(base64String) {
  const normalized = base64String.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(normalized)) {
    throw new Error('VAPID public key geçersiz karakter içeriyor. .env dosyasına yalnızca public key değerini yazın.');
  }
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  const base64 = (normalized + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  if (outputArray.length !== 65 || outputArray[0] !== 4) {
    throw new Error('VAPID public key geçersiz. Edge Function’daki VAPID_PUBLIC_KEY ile .env içindeki VITE_VAPID_PUBLIC_KEY aynı anahtar olmalı.');
  }
  return outputArray;
}

function subscriptionUsesKey(subscription, expectedKey) {
  const existingKey = subscription.options?.applicationServerKey;
  if (!existingKey) return false;

  const existing = new Uint8Array(existingKey);
  return existing.length === expectedKey.length && existing.every((byte, index) => byte === expectedKey[index]);
}

async function createPushSubscription(registration, applicationServerKey) {
  const subscribeOptions = {
    userVisibleOnly: true,
    applicationServerKey,
  };

  try {
    return await registration.pushManager.subscribe(subscribeOptions);
  } catch (firstError) {
    if (firstError?.name !== 'AbortError' && firstError?.code !== 20) {
      throw firstError;
    }

    // Chromium can keep a partially-created push registration after an
    // AbortError. Remove it, refresh the worker, then make one clean retry.
    const partialSubscription = await registration.pushManager.getSubscription();
    if (partialSubscription) {
      try {
        await partialSubscription.unsubscribe();
      } catch (error) {
        console.warn('Partial push subscription could not be removed:', error);
      }
    }

    await registration.update();
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const refreshedRegistration = await navigator.serviceWorker.ready;
    return refreshedRegistration.pushManager.subscribe(subscribeOptions);
  }
}

// Helper: Convert ArrayBuffer to base64 string
function arrayBufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}
