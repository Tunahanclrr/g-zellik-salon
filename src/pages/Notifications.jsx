import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  CalendarX,
  Clock,
  CheckCircle2,
  CheckCheck,
  Trash2,
  Inbox,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabaseClient';
import { useNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from '../hooks/useNotifications';
import { formatDateTime } from '../utils/format';

const typeConfig = {
  reservation_created: { icon: CalendarPlus, color: 'text-green-600', bg: 'bg-green-100', label: 'Yeni Randevu' },
  reservation_cancelled: { icon: CalendarX, color: 'text-red-600', bg: 'bg-red-100', label: 'İptal Edildi' },
  reservation_time_changed: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100', label: 'Saat Değişikliği' },
  reservation_completed: { icon: CheckCircle2, color: 'text-blue-600', bg: 'bg-blue-100', label: 'Tamamlandı' },
};

export default function Notifications() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all'); // all | unread
  const [deleting, setDeleting] = useState(null);

  const { data: notifications = [], isLoading } = useNotifications(200);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const filtered = filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function handleNotificationClick(notif) {
    if (!notif.is_read) {
      markRead.mutate(notif.id);
    }
    if (notif.reservation_id) {
      navigate(`/reservations?highlight=${notif.reservation_id}`);
    }
  }

  async function handleDelete(e, id) {
    e.stopPropagation();
    setDeleting(id);
    try {
      const { error } = await supabase.from('notifications').delete().eq('id', id);
      if (error) throw error;
      toast.success('Bildirim silindi.');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotifications'] });
    } catch (err) {
      toast.error(err.message || 'Bildirim silinemedi.');
    } finally {
      setDeleting(null);
    }
  }

  async function handleClearAll() {
    if (!window.confirm('Tüm bildirimleri silmek istediğinize emin misiniz?')) return;
    try {
      const { error } = await supabase.from('notifications').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
      toast.success('Tüm bildirimler silindi.');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotifications'] });
    } catch (err) {
      toast.error(err.message || 'Bildirimler silinemedi.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bildirimler</h1>
          <p className="text-sm text-gray-500 mt-1">
            {unreadCount > 0 ? `${unreadCount} okunmamış bildirim` : 'Tüm bildirimler okundu'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                filter === 'all' ? 'bg-white shadow-sm text-pink-600' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Tümü
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                filter === 'unread' ? 'bg-white shadow-sm text-pink-600' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Okunmamış
            </button>
          </div>
          {notifications.length > 0 && (
            <button
              onClick={handleClearAll}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Tümünü Sil
            </button>
          )}
        </div>
      </div>

      {unreadCount > 0 && (
        <div className="flex justify-end">
          <button
            onClick={() => markAllRead.mutate()}
            className="flex items-center gap-1.5 text-sm text-pink-600 hover:text-pink-700 font-medium"
          >
            <CheckCheck className="w-4 h-4" />
            Tümünü okundu işaretle
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-pink-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="p-4 bg-gray-100 rounded-full mb-4">
              <Inbox className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-gray-500 font-medium">Bildirim bulunmuyor</p>
            <p className="text-sm text-gray-400 mt-1">
              {filter === 'unread' ? 'Okunmamış bildiriminiz yok.' : 'Yeni bildirimleriniz burada görünecek.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {filtered.map((notif) => {
              const config = typeConfig[notif.type] || typeConfig.reservation_created;
              const Icon = config.icon;
              return (
                <li key={notif.id}>
                  <button
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full flex items-start gap-4 px-4 sm:px-6 py-4 text-left hover:bg-gray-50 transition-colors ${
                      !notif.is_read ? 'bg-pink-50/40' : ''
                    }`}
                  >
                    <div className={`flex-shrink-0 p-2.5 rounded-full ${config.bg}`}>
                      <Icon className={`w-5 h-5 ${config.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-900">
                          {config.label}
                        </p>
                        <span className="text-xs text-gray-400 whitespace-nowrap">
                          {formatDateTime(notif.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-0.5">{notif.message}</p>
                      {notif.customer_name && (
                        <p className="text-xs text-gray-400 mt-1">
                          {notif.customer_name}
                        </p>
                      )}
                    </div>
                    {!notif.is_read && (
                      <span className="flex-shrink-0 w-2.5 h-2.5 mt-2 bg-pink-600 rounded-full" />
                    )}
                    <button
                      onClick={(e) => handleDelete(e, notif.id)}
                      disabled={deleting === notif.id}
                      className="flex-shrink-0 p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Sil"
                    >
                      {deleting === notif.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}