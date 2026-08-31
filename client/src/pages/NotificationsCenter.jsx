import React, { useEffect, useState } from 'react';
import api from '../api.js';

export default function NotificationsCenter() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState('ALL');
  const [error, setError] = useState('');

  function load() {
    api.get('/notifications').then((res) => {
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    }).catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function markRead(id) {
    await api.patch(`/notifications/${id}/read`);
    load();
  }
  async function markAllRead() {
    await api.patch('/notifications/read-all');
    load();
  }

  const visible = filter === 'UNREAD' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="font-display text-2xl font-bold text-deepblue">الإشعارات</h1>
        {unreadCount > 0 && <button className="osrty-btn-outline text-sm" onClick={markAllRead}>تعليم الكل كمقروء ({unreadCount})</button>}
      </div>

      <div className="flex gap-2">
        {[['ALL', 'الكل'], ['UNREAD', 'غير مقروءة']].map(([v, l]) => (
          <button
            key={v}
            onClick={() => setFilter(v)}
            className={`px-3 py-1.5 rounded-lg text-sm ${filter === v ? 'bg-deepblue text-white' : 'border border-black/10'}`}
          >
            {l}
          </button>
        ))}
      </div>

      {error && <p className="text-burgundy">{error}</p>}

      <div className="space-y-2">
        {visible.length === 0 && <p className="text-ink/50 py-8 text-center">لا توجد إشعارات{filter === 'UNREAD' ? ' غير مقروءة' : ''}.</p>}
        {visible.map((n) => (
          <div key={n._id} className={`osrty-card flex justify-between items-start gap-3 ${!n.read ? 'border-gold/50 bg-gold/5' : ''}`}>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 rounded-full bg-deepblue/10 text-deepblue">{n.type}</span>
                {!n.read && <span className="w-2 h-2 rounded-full bg-gold" />}
              </div>
              <p className="font-medium mt-1">{n.title}</p>
              {n.body && <p className="text-sm text-ink/60 mt-0.5">{n.body}</p>}
              <p className="text-xs text-ink/40 mt-1">{new Date(n.createdAt).toLocaleString('ar-EG')}</p>
            </div>
            {!n.read && (
              <button className="text-xs text-deepblue hover:underline shrink-0" onClick={() => markRead(n._id)}>تعليم كمقروء</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
