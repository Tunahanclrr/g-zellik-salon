import { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, CalendarPlus, CalendarX, Clock, CheckCircle2, BadgeCheck, ArrowRight, MessageSquareWarning } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications, useUnreadCount, useMarkNotificationRead, useMarkAllNotificationsRead } from '../hooks/useNotifications';
import { formatDateTime } from '../utils/format';

const typeConfig = {
  reservation_created: { icon: CalendarPlus, color: 'text-green-600', bg: 'bg-green-100' },
  reservation_cancelled: { icon: CalendarX, color: 'text-red-600', bg: 'bg-red-100' },
  reservation_time_changed: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100' },
  reservation_completed: { icon: CheckCircle2, color: 'text-blue-600', bg: 'bg-blue-100' },
  reservation_no_show: { icon: CalendarX, color: 'text-gray-500', bg: 'bg-gray-100' },
  reservation_updated: { icon: Clock, color: 'text-indigo-600', bg: 'bg-indigo-100' },
  reservation_confirmed: { icon: BadgeCheck, color: 'text-emerald-600', bg: 'bg-emerald-100' },
  complaint_created: { icon: MessageSquareWarning, color: 'text-rose-600', bg: 'bg-rose-100' },
};

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const { data: notifications = [] } = useNotifications(50);
  const { data: unreadCount = 0 } = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleNotificationClick(notif) {
    setIsOpen(false);
    if (notif.reservation_id) {
      markRead.mutate(notif.id);
      navigate(`/reservations?highlight=${notif.reservation_id}`);
    } else if (notif.complaint_id) {
      markRead.mutate(notif.id);
      navigate(`/complaints?highlight=${notif.complaint_id}`);
    } else {
      markRead.mutate(notif.id);
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
      >
        <Bell className="w-5 h-5 text-gray-600" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-500 rounded-full">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-gray-200 z-50 max-h-[70vh] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900">Bildirimler</h3>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={() => markAllRead.mutate()}
                  className="flex items-center gap-1 text-xs text-pink-600 hover:text-pink-700"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Tümünü okundu işaretle
                </button>
              )}
              <button
                onClick={() => {
                  setIsOpen(false);
                  navigate('/notifications');
                }}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-pink-600"
              >
                Tümünü Gör
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500">
                Henüz bildirim yok
              </div>
            ) : (
              notifications.map((notif) => {
                const config = typeConfig[notif.type] || typeConfig.reservation_created;
                return (
                  <button
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0 ${
                      !notif.is_read ? 'bg-pink-50/50' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex-shrink-0 p-1.5 rounded-full ${config.bg}`}>
                        <config.icon className={`h-4 w-4 ${config.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {notif.customer_name || 'Müşteri'}
                        </p>
                        <p className="text-xs text-gray-600 line-clamp-2 mt-0.5">{notif.message}</p>
                        <p className="text-xs text-gray-400 mt-1">{formatDateTime(notif.created_at)}</p>
                      </div>
                      {!notif.is_read && (
                        <span className="flex-shrink-0 w-2 h-2 mt-1.5 bg-pink-600 rounded-full" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
