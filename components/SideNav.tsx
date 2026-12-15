'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useLang } from '@/lib/i18n';
import { Capacitor } from '@capacitor/core';

// Menu laterale per PC. Sotto i 1024px è nascosto dal CSS (.side-nav in globals.css),
// quindi su telefono e tablet restano header e barra in basso.
const SECTIONS = ['/home', '/search', '/chat', '/groups', '/notifications', '/profile', '/settings'];

const ICONS = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z"/>,
  search: <><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></>,
  chat: <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>,
  groups: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>,
  notifications: <><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></>,
  profile: <><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
};

export default function SideNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLang();
  const [me, setMe] = useState<{ id: string; username: string | null } | null>(null);
  const [unread, setUnread] = useState(false);
  const active = SECTIONS.some(s => pathname === s || pathname.startsWith(`${s}/`));

  useEffect(() => {
    // Nelle app restano sempre header e barra in basso (anche su tablet)
    if (!active || Capacitor.isNativePlatform()) return;
    let cancelled = false;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (!cancelled) setMe(null); return; }
      const { data } = await supabase.from('users').select('id, username').eq('auth_id', session.user.id).single();
      if (cancelled || !data) return;
      setMe(data);
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', data.id).eq('read', false);
      if (!cancelled) setUnread((count ?? 0) > 0);
    })();
    return () => { cancelled = true; };
  }, [active, pathname]);

  if (!active || !me) return null;

  const openNotifications = () => {
    setUnread(false);
    supabase.from('notifications').update({ read: true }).eq('user_id', me.id).eq('read', false).then(() => {});
    router.push('/notifications');
  };
  const profilePath = me.username ? `/profile/${me.username}` : '/settings';
  const items = [
    { icon: ICONS.home, label: t('nav_home'), path: '/home' },
    { icon: ICONS.search, label: t('nav_search'), path: '/search' },
    { icon: ICONS.chat, label: t('chat_title'), path: '/chat' },
    { icon: ICONS.groups, label: t('groups'), path: '/groups' },
    { icon: ICONS.notifications, label: t('notifications'), path: '/notifications', onClick: openNotifications, dot: unread },
    { icon: ICONS.profile, label: t('profile_title'), path: profilePath },
  ];

  return (
    <nav className="side-nav">
      <button className="side-nav-logo" onClick={() => router.push('/home')}>
        <img src="/logo.png" alt="" width={40} height={40} />JES
      </button>
      {items.map(item => (
        <button key={item.path} className={`side-nav-item${decodeURIComponent(pathname) === item.path ? ' active' : ''}`} onClick={item.onClick ?? (() => router.push(item.path))}>
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">{item.icon}</svg>
          {item.label}
          {item.dot && <span className="side-nav-dot" />}
        </button>
      ))}
      <button className="side-nav-create" onClick={() => router.push('/home?create=1')}>
        <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        {t('groups_create')}
      </button>
    </nav>
  );
}
