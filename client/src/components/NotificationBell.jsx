import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const ref = useRef(null);

  async function load() {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications.slice(0, 8));
      setUnreadCount(res.data.unreadCount);
    } catch {
      // silent - the bell just stays at its last known state
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  async function markRead(id) {
    await api.patch(`/notifications/${id}/read`);
    load();
  }

  async function markAllRead() {
    await api.patch('/notifications/read-all');
    load();
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-full hover:bg-white/10 transition-colors"
        aria-label="Notifications"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-gold text-deepblue-dark text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-80 max-w-[90vw] bg-white text-ink rounded-card shadow-lg border border-black/5 z-20 overflow-hidden">
          <div className="flex justify-between items-center px-4 py-3 border-b border-black/5">
            <span className="font-display font-semibold text-sm">الإشعارات</span>
            {unreadCount > 0 && (
              <button className="text-xs text-deepblue hover:underline" onClick={markAllRead}>تعليم الكل كمقروء</button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 && <p className="text-ink/50 text-sm px-4 py-6 text-center">لا توجد إشعارات.</p>}
            {notifications.map((n) => (
              <button
                key={n._id}
                onClick={() => markRead(n._id)}
                className={`w-full text-right px-4 py-3 border-b border-black/5 last:border-0 hover:bg-cream transition-colors ${!n.read ? 'bg-gold/5' : ''}`}
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="text-sm font-medium">{n.title}</span>
                  {!n.read && <span className="w-2 h-2 rounded-full bg-gold shrink-0 mt-1" />}
                </div>
                {n.body && <p className="text-xs text-ink/60 mt-0.5">{n.body}</p>}
                <p className="text-[11px] text-ink/40 mt-1">{new Date(n.createdAt).toLocaleString('ar-EG')}</p>
              </button>
            ))}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block text-center text-sm py-2.5 text-deepblue hover:bg-cream border-t border-black/5">
            عرض كل الإشعارات
          </Link>
        </div>
      )}
    </div>
  );
}
