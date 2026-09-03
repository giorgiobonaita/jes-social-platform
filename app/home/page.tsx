'use client';
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { initPushNotifications } from '@/lib/pushNotifications';
import { createNotification } from '@/lib/notifications';
import { useLang, T } from '@/lib/i18n';
import FeedPoll from '@/components/FeedPoll';
import CommentsModal from '@/components/CommentsModal';
import CreateMenuModal from '@/components/CreateMenuModal';
import CreatePostModal from '@/components/CreatePostModal';
import CreateTextPostModal from '@/components/CreateTextPostModal';
import CreateVideoModal from '@/components/CreateVideoModal';
import CreateStoryModal from '@/components/CreateStoryModal';
import CreatePollModal from '@/components/CreatePollModal';
import ImageViewerModal from '@/components/ImageViewerModal';
import StoryViewer from '@/components/StoryViewer';
import SearchModal from '@/components/SearchModal';
import NotificationsModal from '@/components/NotificationsModal';
import ProfileModal from '@/components/ProfileModal';
import ChatModal from '@/components/ChatModal';
import GroupsModal from '@/components/GroupsModal';
import InterestsModal from '@/components/InterestsModal';
import AvatarImg from '@/components/AvatarImg';
const ORANGE = '#F07B1D';
const GNG_MAIL = 'mailto:mogideag74@gmail.com';

const ADV_GB  = [
  { imageUrl: '/adv-gb1.png',  url: 'https://www.gbsrl-studioimmobiliare.it/' },
  { imageUrl: '/adv-gb2.png',  url: 'https://www.gbsrl-studioimmobiliare.it/' },
  { imageUrl: '/adv-gb3.png',  url: 'https://www.gbsrl-studioimmobiliare.it/' },
];
const ADV_GNG = [
  { imageUrl: '/adv-gng1.png', url: GNG_MAIL },
  { imageUrl: '/adv-gng2.png', url: GNG_MAIL },
  { imageUrl: '/adv-gng3.png', url: GNG_MAIL },
];
const ADV_GES = [
  { imageUrl: '/adv-ges1.png', url: 'https://gescompany.it/' },
  { imageUrl: '/adv-ges2.png', url: 'https://gescompany.it/' },
  { imageUrl: '/adv-ges3.png', url: 'https://gescompany.it/' },
];
const ADV_MER = [
  { imageUrl: '/adv-mer1.png', url: 'https://www.mercury-auctions.com/it_it/index/' },
  { imageUrl: '/adv-mer2.png', url: 'https://www.mercury-auctions.com/it_it/index/' },
  { imageUrl: '/adv-mer3.png', url: 'https://www.mercury-auctions.com/it_it/index/' },
];
const ADV_SPIDI = [
  { imageUrl: '/adv-spidi1.png', url: 'https://www.facebook.com/profile.php?id=100077487938941' },
  { imageUrl: '/adv-spidi2.png', url: 'https://www.facebook.com/profile.php?id=100077487938941' },
  { imageUrl: '/adv-spidi3.png', url: 'https://www.facebook.com/profile.php?id=100077487938941' },
];

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function formatTimeAgo(isoDate: string, nowLabel: string, minSuffix: string, hSuffix: string, dSuffix: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return nowLabel;
  if (m < 60) return `${m} ${minSuffix}`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${hSuffix}`;
  return `${Math.floor(h / 24)} ${dSuffix}`;
}

const ARTIST_TYPES = ['hobby_artist', 'pro_artist', 'student'];
const AZIENDE_TYPES = ['gallery'];

const SEEN_KEY = 'jes_seen_posts';
const MAX_SEEN = 300;

function getSeenIds(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); }
}
function markSeen(id: string) {
  try {
    const arr = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    if (!arr.includes(id)) { arr.push(id); if (arr.length > MAX_SEEN) arr.splice(0, arr.length - MAX_SEEN); localStorage.setItem(SEEN_KEY, JSON.stringify(arr)); }
  } catch {}
}

function scorePosts(posts: any[], categoryScores: Record<string, number>, interests: string[]): any[] {
  return posts.map(p => {
    const cat = p.group_name || '';
    const score = (categoryScores[cat] || 0) + (interests.includes(cat) ? 10 : 0);
    return { ...p, _score: score };
  });
}

function buildFeed(
  posts: any[],
  viewerUsername?: string | null,
  userType?: string | null,
  categoryScores?: Record<string, number> | null,
  interests?: string[] | null,
  algoActive?: boolean,
  isAndroid?: boolean,
): any[] {
  let orderedPosts = [...posts];

  if (algoActive && categoryScores && interests) {
    const seenIds = typeof window !== 'undefined' ? getSeenIds() : new Set<string>();
    const scored = scorePosts(posts, categoryScores, interests);
    const unseen = scored.filter(p => !seenIds.has(p.id));
    const seen = scored.filter(p => seenIds.has(p.id));
    const relevantUnseen = unseen.filter(p => p._score > 0).sort((a, b) => b._score - a._score);
    const restUnseen = shuffleArray(unseen.filter(p => p._score === 0));
    // Mix: ogni 4 rilevanti inserisce 1 casuale non visto
    orderedPosts = [];
    let ri = 0;
    for (let i = 0; i < relevantUnseen.length; i++) {
      orderedPosts.push(relevantUnseen[i]);
      if ((i + 1) % 4 === 0 && ri < restUnseen.length) orderedPosts.push(restUnseen[ri++]);
    }
    orderedPosts.push(...restUnseen.slice(ri));
    // Post già visti in fondo
    orderedPosts.push(...seen.sort((a, b) => b._score - a._score));
  }

  const feed: any[] = [];
  const isMercury = viewerUsername === 'giuseppemercury';
  const now = new Date();
  const spidiBoost = now >= new Date('2026-05-07') && now < new Date('2026-05-10');
  const spidiPool = spidiBoost ? [...ADV_SPIDI, ...ADV_SPIDI, ...ADV_SPIDI, ...ADV_SPIDI] : [...ADV_SPIDI, ...ADV_SPIDI];
  const advList = isMercury
    ? shuffleArray([...ADV_GB, ...ADV_GNG, ...ADV_GES, ...ADV_MER, ...ADV_MER, ...spidiPool])
    : shuffleArray([...ADV_GB, ...ADV_GNG, ...ADV_GES, ...ADV_MER, ...spidiPool]);

  if (isAndroid) {
    // Android: AdMob nativo ogni 3 post
    let adSlotIdx = 0;
    for (let i = 0; i < orderedPosts.length; i++) {
      feed.push(orderedPosts[i]);
      if ((i + 1) % 3 === 0) {
        adSlotIdx++;
        feed.push({ type: 'adv_admob', id: `adv_admob_${adSlotIdx}_${Date.now()}` });
      }
    }
  } else {
    // Web: pubblicità clienti ogni 4 post
    let advIdx = 0;
    let arcInserted = false;
    const spidiRandom = ADV_SPIDI[Math.floor(Math.random() * ADV_SPIDI.length)];
    const nextAdv = () => {
      const sp = advList[advIdx % advList.length];
      advIdx++;
      return { type: 'adv', id: `adv_${advIdx}_${Date.now()}`, imageUrl: sp.imageUrl, url: sp.url };
    };
    for (let i = 0; i < orderedPosts.length; i++) {
      feed.push(orderedPosts[i]);
      if ((i + 1) % 4 === 0) {
        if (spidiBoost && advIdx === 0) {
          advIdx++;
          feed.push({ type: 'adv', id: `adv_spidi_first_${Date.now()}`, imageUrl: spidiRandom.imageUrl, url: spidiRandom.url });
        } else {
          feed.push(nextAdv());
        }
        if (!arcInserted && advIdx === 2) {
          if (userType && ARTIST_TYPES.includes(userType)) {
            feed.push({ type: 'adv_arc', id: `adv_arc_${Date.now()}`, arcType: 'artisti' });
            arcInserted = true;
          } else if (userType && AZIENDE_TYPES.includes(userType)) {
            feed.push({ type: 'adv_arc', id: `adv_arc_${Date.now()}`, arcType: 'aziende' });
            arcInserted = true;
          }
        }
      }
    }
  }
  return feed;
}

interface UserStoryGroup {
  userId: string; username: string; name: string; avatarUrl: string | null;
  stories: { id: string; imageUrl: string; timeAgo: string }[];
}

// ── Story Ring ──────────────────────────────────────────────────────────────────
function StoryRing({ id, username, label, seed, avatarUrl, isCustom, hasUnwatched, onPress }: {
  id: string; username: string; label?: string; seed?: string; avatarUrl?: string | null;
  isCustom?: boolean; hasUnwatched?: boolean; onPress: () => void;
}) {
  return (
    <div className="story-ring" onClick={onPress} tabIndex={0} role="button">
      <div style={{ position: 'relative' }}>
        <div className={`story-ring-border${(!hasUnwatched && !isCustom) ? ' no-story' : ''}`}>
          <div className="story-ring-inner">
            <AvatarImg uri={avatarUrl} size={56} seed={seed} style={{ borderRadius: '12px', width: '100%', height: '100%' }} />
          </div>
        </div>
        {isCustom && (
          <div className="story-add-btn">
            <svg width="12" height="12" fill="white" viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
          </div>
        )}
      </div>
      <span className="story-ring-label">{label ?? username}</span>
    </div>
  );
}

// ── Report Sheet ──────────────────────────────────────────────────────────────
const REPORT_TYPES = [
  { id: 'spam', label: 'Spam' },
  { id: 'offensive', label: 'Contenuto offensivo' },
  { id: 'harassment', label: 'Molestie' },
  { id: 'fake', label: 'Informazioni false' },
  { id: 'other', label: 'Altro' },
];

function ReportSheet({ postId, currentUserId, reportedUserId, onDone }: { postId: string; currentUserId: string | null; reportedUserId: string | null; onDone: () => void }) {
  const { t } = useLang();
  const [type, setType] = useState('spam');
  const [desc, setDesc] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  if (sent) return (
    <>
      <p className="confirm-title">{t('report_sent_title')}</p>
      <p className="confirm-msg">{t('report_sent_msg')}</p>
      <button className="confirm-btn-cancel" onClick={onDone}>{t('report_close')}</button>
    </>
  );

  return (
    <>
      <p className="confirm-title">{t('report_title')}</p>
      <div style={{ textAlign: 'left', width: '100%', marginBottom: 12 }}>
        {REPORT_TYPES.map(rt => (
          <label key={rt.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', cursor: 'pointer' }}>
            <input type="radio" name="rtype" value={rt.id} checked={type === rt.id} onChange={() => setType(rt.id)} style={{ accentColor: ORANGE }} />
            <span style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: '#111' }}>{rt.label}</span>
          </label>
        ))}
      </div>
      <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder={t('report_desc_ph')} rows={3} style={{ width: '100%', borderRadius: 10, border: '1px solid #EEE', padding: 10, fontFamily: 'var(--font-body)', fontSize: 14, resize: 'none', outline: 'none', boxSizing: 'border-box', marginBottom: 12 } as any} />
      <button className="confirm-btn-danger" onClick={async () => {
        setSending(true);
        await supabase.from('reports').insert({ reporter_id: currentUserId || null, reported_user_id: reportedUserId || null, post_id: postId, type, description: desc.trim() || null });
        setSending(false); setSent(true);
      }}>{sending ? '…' : t('report_send')}</button>
      <button className="confirm-btn-cancel" onClick={onDone}>{t('cancel')}</button>
    </>
  );
}

// ── Post Card ─────────────────────────────────────────────────────────────────
function PostCard({ post, currentUserAvatar, currentUsername, onComment, onUserPress, onDelete, onBlock, isAdmin, onImagePress, isFollowingAuthor, onFollowAuthor, onUnfollowAuthor, onShareToast, onLiked, onGuestAction }: {
  post: any; currentUserAvatar?: string | null; currentUsername?: string | null;
  onComment: () => void; onUserPress: (id: string, username?: string) => void;
  onDelete: () => void; onBlock: (userId: string) => void; isAdmin: boolean;
  onImagePress: (url: string) => void;
  isFollowingAuthor?: boolean; onFollowAuthor?: (userId: string) => void; onUnfollowAuthor?: (userId: string) => void;
  onShareToast?: () => void;
  onLiked?: (groupName: string) => void;
  onGuestAction?: () => void;
}) {
  const { t } = useLang();
  const [liked, setLiked] = useState(post.isLiked);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [viewsCount, setViewsCount] = useState(post.viewsCount || 0);
  const [saved, setSaved] = useState(false);
  const viewedRef = useRef(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'delete' | 'report' | 'ban' | 'block' | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [editingCaption, setEditingCaption] = useState(false);
  const [editCaptionText, setEditCaptionText] = useState('');
  const [caption, setCaption] = useState(post.caption || '');
  const [likersVisible, setLikersVisible] = useState(false);
  const [likers, setLikers] = useState<{ id: string; username: string; name: string; avatar_url: string | null }[]>([]);
  const [loadingLikers, setLoadingLikers] = useState(false);

  const openLikers = async () => {
    if (likesCount === 0) return;
    setLikersVisible(true);
    setLoadingLikers(true);
    const { data } = await supabase
      .from('likes')
      .select('user_id, users(id, username, name, avatar_url)')
      .eq('post_id', post.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setLikers((data || []).map((l: any) => l.users).filter(Boolean));
    setLoadingLikers(false);
  };
  const [previewComments, setPreviewComments] = useState<{ id: string; username: string; text: string }[]>([]);
  const lastTap = useRef<number>(0);
  const [heartAnim, setHeartAnim] = useState(false);

  const isOfficial = post.author?.role === 'official' || post.author?.role === 'admin';
  const photos: string[] = post.imageUrls && post.imageUrls.length > 0 ? post.imageUrls : post.imageUrl ? [post.imageUrl] : [];
  const isCarousel = photos.length > 1;
  const isOwn = post.userId && post.currentUserId && post.userId === post.currentUserId;

  useEffect(() => { setLiked(post.isLiked); }, [post.isLiked]);
  useEffect(() => { setLikesCount(post.likesCount); }, [post.likesCount]);

  useEffect(() => {
    if (viewedRef.current || !post.id) return;
    viewedRef.current = true;
    markSeen(post.id);
    supabase.rpc('increment_post_views', { pid: post.id }).then(() => {
      setViewsCount((v: number) => v + 1);
    });
  }, [post.id]);

  useEffect(() => {
    if (!post.currentUserId) return;
    supabase.from('saves').select('id').eq('post_id', post.id).eq('user_id', post.currentUserId).maybeSingle()
      .then(({ data }) => { if (data) setSaved(true); });
  }, [post.id, post.currentUserId]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('comments').select('id, text, user_id, users(username)')
        .eq('post_id', post.id).order('created_at', { ascending: true }).limit(4);
      if (!data) return;
      setPreviewComments(data.map((c: any) => ({ id: c.id, text: c.text || '', username: (c.users as any)?.username || 'utente' })));
    })();
  }, [post.id]);

  const toggleLike = async () => {
    if (!post.currentUserId) { console.warn('[like] no currentUserId'); onGuestAction?.(); return; }
    if (liked) {
      setLiked(false); setLikesCount((p: number) => p - 1);
      const { error } = await supabase.from('likes').delete().eq('post_id', post.id).eq('user_id', post.currentUserId);
      if (error) { console.error('[like] delete error:', error); setLiked(true); setLikesCount((p: number) => p + 1); }
    } else {
      setLiked(true); setLikesCount((p: number) => p + 1);
      const { error } = await supabase.from('likes').insert({ post_id: post.id, user_id: post.currentUserId });
      if (error) { console.error('[like] insert error:', error); setLiked(false); setLikesCount((p: number) => p - 1); return; }
      if (post.groupName) onLiked?.(post.groupName);
      if (post.userId && post.userId !== post.currentUserId) {
        createNotification({ user_id: post.userId, actor_id: post.currentUserId, type: 'like', post_id: post.id });
      }
    }
  };

  const toggleSave = async () => {
    if (!post.currentUserId) return;
    if (saved) {
      setSaved(false);
      await supabase.from('saves').delete().eq('post_id', post.id).eq('user_id', post.currentUserId);
    } else {
      setSaved(true);
      await supabase.from('saves').insert({ post_id: post.id, user_id: post.currentUserId });
    }
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!post.currentUserId) { onGuestAction?.(); }
      else {
        setHeartAnim(true);
        setTimeout(() => setHeartAnim(false), 800);
        if (!liked) {
          setLiked(true);
          setLikesCount((p: number) => p + 1);
          supabase.from('likes').insert({ post_id: post.id, user_id: post.currentUserId });
          if (post.userId && post.userId !== post.currentUserId) {
            createNotification({ user_id: post.userId, actor_id: post.currentUserId, type: 'like', post_id: post.id });
          }
        }
      }
    }
    lastTap.current = now;
  };

  const handleEditCaption = async () => {
    const trimmed = editCaptionText.trim();
    if (!trimmed) return;
    await supabase.from('posts').update({ caption: trimmed }).eq('id', post.id);
    setCaption(trimmed);
    setEditingCaption(false);
  };

  const POST_DELETE_REASONS = [
    'Contenuto inappropriato',
    'Spam',
    'Violazione copyright',
    'Nudità o contenuto sessuale',
    'Violenza o contenuto pericoloso',
    'Odio o molestia',
  ];

  const handleDelete = async () => {
    setConfirmAction(null); setMenuOpen(false);
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      // On native, API routes don't exist — delete directly via Supabase
      await supabase.from('likes').delete().eq('post_id', post.id);
      await supabase.from('comments').delete().eq('post_id', post.id);
      await supabase.from('post_tags').delete().eq('post_id', post.id);
      await supabase.from('saves').delete().eq('post_id', post.id);
      await supabase.from('posts').delete().eq('id', post.id);
    } else {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await fetch('/api/admin-delete-post', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
          body: JSON.stringify({ post_id: post.id, reason: deleteReason || undefined }),
        });
      }
    }
    setDeleteReason('');
    onDelete();
  };

  const handleBan = async () => {
    setConfirmAction(null); setMenuOpen(false);
    if (!post.userId) return;
    const { data: { session } } = await supabase.auth.getSession();
    await fetch('/api/admin-ban-user', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${session?.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: post.userId }),
    });
  };

  const handleBlock = async () => {
    setConfirmAction(null); setMenuOpen(false);
    if (!post.currentUserId || !post.userId) return;
    const { error } = await supabase.from('blocked_users').upsert(
      { blocker_id: post.currentUserId, blocked_id: post.userId },
      { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }
    );
    if (!error) onBlock(post.userId);
  };

  const LINK_RE = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9][a-zA-Z0-9-]*\.(?:com|it|net|org|io|co|uk|de|fr|es|eu|app|dev|me|info|biz|edu)(?:\/[^\s]*)?)/g;
  const renderCaption = (text: string) => {
    const parts: { text: string; isUrl: boolean }[] = [];
    let last = 0; let match;
    const re = new RegExp(LINK_RE.source, 'g');
    while ((match = re.exec(text)) !== null) {
      if (match.index > last) parts.push({ text: text.slice(last, match.index), isUrl: false });
      parts.push({ text: match[0], isUrl: true });
      last = match.index + match[0].length;
    }
    if (last < text.length) parts.push({ text: text.slice(last), isUrl: false });
    return parts.map((p, i) => p.isUrl
      ? <a key={i} href={p.text.startsWith('http') ? p.text : `https://${p.text}`} target="_blank" rel="noopener noreferrer" style={{ color: ORANGE, textDecoration: 'underline' }}>{p.text}</a>
      : <span key={i}>{p.text}</span>
    );
  };

  return (
    <>
      <div className="pc-post">
        {/* Header */}
        <div className="pc-header">
          <div className="pc-avatar-ring" onClick={() => onUserPress(post.userId, post.author?.username)} style={{ cursor: 'pointer' }}>
            <AvatarImg uri={post.author?.avatarUrl} size={40} seed={post.author?.username} className="pc-avatar-img" style={{ borderRadius: '50%' }} />
          </div>
          <div className="pc-meta" onClick={() => onUserPress(post.userId, post.author?.username)} style={{ cursor: 'pointer' }}>
            <div className="pc-username">
              {post.author?.username}{post.groupName ? ` — ${post.groupName}` : ''}
              {isOfficial && (
                <svg style={{ marginLeft: 3, verticalAlign: 'middle', flexShrink: 0 }} width="15" height="15" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="12" fill="#F07B1D"/>
                  <path d="M7 12.5l3.5 3.5 6.5-7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                </svg>
              )}
            </div>
            <div className="pc-discipline">{post.author?.discipline}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
            <span className="pc-timeago">{post.timeAgo}</span>
            {post.createdAt && (
              <span style={{ fontFamily: 'var(--font-body)', fontSize: 10, color: '#BBBBBB' }}>
                {new Date(post.createdAt).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
              </span>
            )}
          </div>
          {!isOwn && !isFollowingAuthor && post.currentUserId && onFollowAuthor && (
            <button onClick={async () => {
              if (!post.currentUserId || !post.userId) return;
              onFollowAuthor(post.userId);
              const { error } = await supabase.from('follows').insert({ follower_id: post.currentUserId, followed_id: post.userId });
              if (error) { console.error('follow insert error:', error); onUnfollowAuthor?.(post.userId); }
            }} style={{ background: 'none', border: `1.5px solid ${ORANGE}`, borderRadius: 20, padding: '3px 10px', cursor: 'pointer', marginRight: 4 }}>
              <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 12, color: ORANGE }}>{t('post_follow_btn')}</span>
            </button>
          )}
          <button className="pc-more-btn" onClick={() => setMenuOpen(true)}>
            <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
          </button>
        </div>

        {/* Video post */}
        {post.postType === 'video' && (post as any).videoUrl && (
          <div style={{ background: '#000', width: '100%' }}>
            <video
              src={(post as any).videoUrl}
              controls playsInline
              style={{ width: '100%', maxHeight: '65vw', display: 'block', objectFit: 'contain' }}
            />
          </div>
        )}

        {/* Text post (plain) */}
        {post.postType === 'plain_text' && (
          <div onClick={handleDoubleTap} style={{ position: 'relative', width: '100%', padding: '20px 20px 4px', boxSizing: 'border-box', cursor: 'pointer', background: '#fff' }}>
            {heartAnim && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, pointerEvents: 'none' }}>
                <svg width="90" height="90" fill="#F07B1D" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 2px 12px rgba(0,0,0,0.2))', animation: 'heartPop 0.8s ease forwards' }}>
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </div>
            )}
            <p style={{ fontFamily: 'var(--font-body)', fontSize: 16, color: '#111', lineHeight: 1.55, margin: 0, wordBreak: 'break-word' }}>
              {post.caption}
            </p>
          </div>
        )}

        {/* Text post (styled with bg) */}
        {post.postType === 'text' && post.textBg && (
          <div onClick={handleDoubleTap} style={{ position: 'relative', width: '100%', aspectRatio: '1', background: post.textBg, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 28, boxSizing: 'border-box', cursor: 'pointer' }}>
            {heartAnim && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, pointerEvents: 'none' }}>
                <svg width="90" height="90" fill="white" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 2px 12px rgba(0,0,0,0.35))', animation: 'heartPop 0.8s ease forwards' }}>
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </div>
            )}
            <p style={{ fontFamily: 'var(--font-display)', fontSize: post.textSize || 28, fontWeight: 700, color: post.textColor || '#fff', textAlign: (post.textAlign as any) || 'center', lineHeight: 1.35, margin: 0, wordBreak: 'break-word', textShadow: post.textColor === '#FFFFFF' ? '0 1px 8px rgba(0,0,0,0.2)' : '0 1px 8px rgba(255,255,255,0.1)' }}>
              {post.caption}
            </p>
          </div>
        )}

        {/* Image / Carousel */}
        {post.postType !== 'text' && post.postType !== 'plain_text' && post.postType !== 'video' && photos.length > 0 && (
          <div className="pc-image-wrap" onClick={handleDoubleTap} style={{ position: 'relative' }}>
            {heartAnim && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, pointerEvents: 'none' }}>
                <svg width="90" height="90" fill="white" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 2px 12px rgba(0,0,0,0.35))', animation: 'heartPop 0.8s ease forwards' }}>
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </div>
            )}
            <style>{`@keyframes heartPop { 0%{transform:scale(0);opacity:1} 40%{transform:scale(1.2);opacity:1} 70%{transform:scale(1);opacity:1} 100%{transform:scale(1.1);opacity:0} }`}</style>
            {isCarousel ? (
              <>
                <div className="pc-carousel-track" style={{ transform: `translateX(-${carouselIdx * 100}%)` }}>
                  {photos.map((url, i) => (
                    imgErrors[i]
                      ? <div key={i} className="pc-carousel-slide" style={{ background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="40" height="40" fill="none" stroke="#ccc" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg></div>
                      : <img key={i} src={url} alt="post" className="pc-carousel-slide" onClick={() => onImagePress(url)} onError={() => setImgErrors(p => ({ ...p, [i]: true }))} />
                  ))}
                </div>
                <div className="pc-dots">
                  {photos.map((_, i) => <div key={i} className={`pc-dot${i === carouselIdx ? ' active' : ''}`} />)}
                </div>
                <button className="pc-carousel-prev" onClick={e => { e.stopPropagation(); setCarouselIdx(p => Math.max(0, p - 1)); }} style={{ display: carouselIdx === 0 ? 'none' : 'flex' }}>‹</button>
                <button className="pc-carousel-next" onClick={e => { e.stopPropagation(); setCarouselIdx(p => Math.min(photos.length - 1, p + 1)); }} style={{ display: carouselIdx === photos.length - 1 ? 'none' : 'flex' }}>›</button>
              </>
            ) : (
              imgErrors[0]
                ? <div className="pc-single-img" style={{ background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="40" height="40" fill="none" stroke="#ccc" strokeWidth="1.5" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg></div>
                : <img src={photos[0]} alt="post" className="pc-single-img" onClick={() => onImagePress(photos[0])} onError={() => setImgErrors(p => ({ ...p, 0: true }))} />
            )}
          </div>
        )}

        {/* Actions */}
        <div className="pc-actions">
          <div className="pc-actions-left">
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button className={`pc-action-btn${liked ? ' liked' : ''}`} onClick={toggleLike}>
                {liked
                  ? <svg width="32" height="32" fill={ORANGE} viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                  : <svg width="32" height="32" fill="none" stroke="#111" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                }
              </button>
              {likesCount > 0 && (
                <span onClick={openLikers} style={{ fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 14, color: '#111', cursor: 'pointer' }}>
                  {likesCount.toLocaleString('it-IT')}
                </span>
              )}
            </div>
            <button className="pc-action-btn" onClick={onComment}>
              <svg width="30" height="30" fill="none" stroke="#111" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
            </button>
            <button className="pc-action-btn" onClick={async () => {
              const shareUrl = `https://jessocial.com/post/${post.id}`;
              const shareTitle = `Post di @${post.author?.username} su JES`;
              try {
                const { Capacitor } = await import('@capacitor/core');
                if (Capacitor.isNativePlatform()) {
                  const { Share } = await import('@capacitor/share');
                  await Share.share({ title: shareTitle, url: shareUrl, dialogTitle: 'Condividi post' });
                  return;
                }
              } catch {}
              if (navigator.share) {
                try { await navigator.share({ title: shareTitle, url: shareUrl }); return; } catch (e: any) { if (e?.name === 'AbortError') return; }
              }
              try { await navigator.clipboard.writeText(shareUrl); } catch {}
              onShareToast?.();
            }}>
              <svg width="30" height="30" fill="none" stroke="#111" strokeWidth="1.8" viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {!isOwn && (
              <button className="pc-action-btn" title="Segnala" onClick={() => { setMenuOpen(false); setTimeout(() => setConfirmAction('report'), 50); }} style={{ opacity: 0.55 }}>
                <svg width="26" height="26" fill="none" stroke="#888" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              </button>
            )}
            <button className={`pc-action-btn${saved ? ' saved' : ''}`} onClick={toggleSave}>
              {saved
                ? <svg width="30" height="30" fill={ORANGE} viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>
                : <svg width="30" height="30" fill="none" stroke="#111" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>
              }
            </button>
          </div>
        </div>

        {/* Text block */}
        <div className="pc-text">
          {viewsCount > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
              <svg width="14" height="14" fill="none" stroke="#AAAAAA" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: '#AAAAAA' }}>{viewsCount.toLocaleString('it-IT')}</span>
            </div>
          )}

          {caption && post.postType !== 'text' && post.postType !== 'plain_text' && (
            <div className="pc-caption-wrap" onClick={() => setExpanded(p => !p)}>
              <span className="pc-caption">
                <strong className="pc-caption-user">{post.author?.username} </strong>
                {!expanded && caption.length > 80 ? renderCaption(caption.slice(0, 80)) : renderCaption(caption)}
              </span>
              {!expanded && caption.length > 80 && <span className="pc-more"> {t('post_more')}</span>}
            </div>
          )}

          {post.tags && post.tags.length > 0 && (
            <p className="pc-hashtags">{post.tags.map((t: string) => `#${t}`).join('  ')}</p>
          )}

          {previewComments.length > 0 && (
            <div className="pc-comments-preview">
              {previewComments.map(c => (
                <p key={c.id} className="pc-comment-line">
                  <strong>{c.username} </strong>{c.text}
                </p>
              ))}
            </div>
          )}

          {post.commentsCount > 4 && (
            <button className="pc-view-comments" onClick={onComment}>{t('post_see_all_comments')} {post.commentsCount} {t('post_comments_label')}</button>
          )}
          {post.commentsCount > 0 && post.commentsCount <= 4 && (
            <button className="pc-view-comments" onClick={onComment}>{t('post_see_comments')}</button>
          )}
        </div>

        {/* Quick comment bar */}
        <div className="pc-quick-comment" onClick={onComment}>
          <div className="pc-quick-avatar">
            <AvatarImg uri={currentUserAvatar} size={28} seed={currentUsername ?? 'tu'} style={{ borderRadius: '50%' }} />
          </div>
          <div className="pc-quick-input">
            <span className="pc-quick-placeholder">{t('add_comment')}</span>
          </div>
        </div>
      </div>

      {/* Likers Bottom Sheet */}
      {likersVisible && (
        <div className="modal-overlay" onClick={() => setLikersVisible(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{ maxHeight: '60vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-handle" />
            <p style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, color: '#111', margin: '0 0 12px', paddingLeft: 4 }}>
              {likesCount.toLocaleString('it-IT')} {likesCount === 1 ? 'like' : 'like'}
            </p>
            {loadingLikers
              ? <div style={{ display: 'flex', justifyContent: 'center', padding: 20 }}><div className="spin" /></div>
              : <div style={{ overflowY: 'auto', flex: 1 }}>
                  {likers.map(u => (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 10, paddingBottom: 10, borderBottom: '1px solid #F5F5F5' }}>
                      <AvatarImg uri={u.avatar_url} size={38} seed={u.username} style={{ borderRadius: '50%' }} />
                      <div>
                        <div style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 14, color: '#111' }}>{u.username}</div>
                        {u.name && <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: '#888' }}>{u.name}</div>}
                      </div>
                    </div>
                  ))}
                </div>
            }
          </div>
        </div>
      )}

      {/* 3-dot Menu Bottom Sheet */}
      {menuOpen && (
        <div className="modal-overlay" onClick={() => setMenuOpen(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="modal-handle" />
            <p className="pc-sheet-title">{post.author?.username}</p>

            {isOwn && (
              <div className="pc-sheet-option" onClick={() => { setMenuOpen(false); setEditCaptionText(caption); setTimeout(() => setEditingCaption(true), 200); }}>
                <svg width="20" height="20" fill="none" stroke="#555" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                <span>{t('edit_msg')}</span>
              </div>
            )}
            {(isOwn || isAdmin) && (
              <div className="pc-sheet-option danger" onClick={() => { setMenuOpen(false); setTimeout(() => setConfirmAction('delete'), 200); }}>
                <svg width="20" height="20" fill="none" stroke="#FF3B30" strokeWidth="1.8" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
                <span>{isAdmin && !isOwn ? t('delete_post_admin') : t('delete_post')}</span>
              </div>
            )}
            {isAdmin && !isOwn && post.userId && (
              <div className="pc-sheet-option danger" onClick={() => { setMenuOpen(false); setTimeout(() => setConfirmAction('ban'), 200); }}>
                <svg width="20" height="20" fill="none" stroke="#FF3B30" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                <span>{t('ban_user')}</span>
              </div>
            )}
            <div className="pc-sheet-divider" />
            <div className="pc-sheet-option" onClick={() => { setMenuOpen(false); setTimeout(() => setConfirmAction('report'), 200); }}>
              <svg width="20" height="20" fill="none" stroke="#555" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              <span>{t('report')}</span>
            </div>
            {!isOwn && post.userId && (
              <div className="pc-sheet-option danger" onClick={() => { setMenuOpen(false); setTimeout(() => setConfirmAction('block'), 200); }}>
                <svg width="20" height="20" fill="none" stroke="#FF3B30" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                <span>{t('block_user')}</span>
              </div>
            )}
            <div className="pc-sheet-cancel" onClick={() => setMenuOpen(false)}>{t('cancel')}</div>
          </div>
        </div>
      )}

      {/* Edit caption sheet */}
      {editingCaption && (
        <div className="modal-overlay" onClick={() => setEditingCaption(false)}>
          <div className="modal-sheet" onClick={e => e.stopPropagation()}>
            <div className="modal-handle" />
            <p className="pc-sheet-title">{t('edit_msg')}</p>
            <textarea
              autoFocus
              value={editCaptionText}
              onChange={e => setEditCaptionText(e.target.value)}
              maxLength={2000}
              rows={5}
              style={{ width: '100%', fontFamily: 'var(--font-body)', fontSize: 15, color: '#111', border: '1.5px solid #EEE', borderRadius: 14, padding: '12px 14px', outline: 'none', resize: 'none', boxSizing: 'border-box', marginBottom: 12 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setEditingCaption(false)} style={{ flex: 1, padding: '12px 0', borderRadius: 14, border: '1.5px solid #EEE', background: 'none', fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 15, color: '#555', cursor: 'pointer' }}>{t('cancel')}</button>
              <button onClick={handleEditCaption} disabled={!editCaptionText.trim()} style={{ flex: 1, padding: '12px 0', borderRadius: 14, border: 'none', background: ORANGE, fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, color: '#fff', cursor: 'pointer', opacity: editCaptionText.trim() ? 1 : 0.4 }}>{t('save')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm dialogs */}
      {confirmAction && (
        <div className="modal-overlay center" onClick={() => setConfirmAction(null)}>
          <div className="confirm-card" onClick={e => e.stopPropagation()}>
            {confirmAction === 'delete' && <>
              <p className="confirm-title">{t('confirm_delete_post')}</p>
              <p className="confirm-msg">{t('confirm_delete_msg')}</p>
              {isAdmin && (
                <div style={{ marginBottom: 12, textAlign: 'left' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#888', marginBottom: 6 }}>MOTIVO (opzionale)</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {POST_DELETE_REASONS.map(r => (
                      <button key={r} onClick={() => setDeleteReason(prev => prev === r ? '' : r)}
                        style={{ background: deleteReason === r ? '#FF3B30' : '#F5F5F5', color: deleteReason === r ? '#fff' : '#555', border: 'none', borderRadius: 20, padding: '4px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button className="confirm-btn-danger" onClick={handleDelete}>{t('delete')}</button>
              <button className="confirm-btn-cancel" onClick={() => { setConfirmAction(null); setDeleteReason(''); }}>{t('cancel')}</button>
            </>}
            {confirmAction === 'ban' && <>
              <p className="confirm-title">{t('confirm_ban_title')} {post.author?.username}</p>
              <p className="confirm-msg">{t('confirm_ban_msg')}</p>
              <button className="confirm-btn-danger" onClick={handleBan}>{t('confirm_ban_btn')}</button>
              <button className="confirm-btn-cancel" onClick={() => setConfirmAction(null)}>{t('cancel')}</button>
            </>}
            {confirmAction === 'report' && <ReportSheet postId={post.id} currentUserId={post.currentUserId} reportedUserId={post.userId} onDone={() => setConfirmAction(null)} />}
            {confirmAction === 'block' && <>
              <p className="confirm-title">{t('confirm_block_title')} {post.author?.username}</p>
              <p className="confirm-msg">{t('confirm_block_msg')}</p>
              <button className="confirm-btn-danger" onClick={handleBlock}>{t('confirm_block_btn')}</button>
              <button className="confirm-btn-cancel" onClick={() => setConfirmAction(null)}>{t('cancel')}</button>
            </>}
          </div>
        </div>
      )}
    </>
  );
}

// ── ADV Card ──────────────────────────────────────────────────────────────────
function AdvCard({ imageUrl, url }: { imageUrl: string; url: string }) {
  const { t } = useLang();
  const handleClick = () => {
    if (url.startsWith('mailto:')) { window.location.href = url; } else { window.open(url, '_blank'); }
  };
  return (
    <div className="adv-card" style={{ cursor: 'pointer' }} onClick={handleClick}>
      <div style={{ display: 'flex' }}>
        <div className="adv-badge">
          <svg width="11" height="11" fill="none" stroke="#888" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          <span className="adv-badge-text">{t('adv_sponsored')}</span>
        </div>
      </div>
      <img className="adv-img" src={imageUrl} alt="sponsor" loading="lazy" />
      <div className="adv-footer">
        <div className="adv-link-btn">
          <span className="adv-link-text">{t('adv_visit_link')}</span>
          <svg width="14" height="14" fill="none" stroke="white" strokeWidth="2.5" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </div>
      </div>
    </div>
  );
}

// ── AdMob Native Card ────────────────────────────────────────────────────────
// Test ID — sostituire con ca-app-pub-7262939503322959/2114172763 quando AdMob approva
const AD_UNIT_ID = 'ca-app-pub-3940256099942544/2247696110';

function AdvAdMobCard() {
  const ref = useRef<HTMLDivElement>(null);
  const adLoadedRef = useRef(false);
  const pluginRef = useRef<import('@/lib/admob-native').AdMobNativePlugin | null>(null);
  const rafRef = useRef<number>(0);
  const lastYRef = useRef<number>(-9999);

  useEffect(() => {
    let destroyed = false;

    const init = async () => {
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;

        const { AdMobNative } = await import('@/lib/admob-native');
        pluginRef.current = AdMobNative;
        await AdMobNative.initialize();

        const el = ref.current;
        if (!el || destroyed) return;

        const rect = el.getBoundingClientRect();
        await AdMobNative.load({
          adUnitId: AD_UNIT_ID,
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
        });
        if (destroyed) { AdMobNative.destroy(); return; }
        adLoadedRef.current = true;

        // Sync position every frame so the native view stays glued to the placeholder
        const sync = () => {
          if (!ref.current || !adLoadedRef.current) { rafRef.current = requestAnimationFrame(sync); return; }
          const r = ref.current.getBoundingClientRect();
          const newY = r.top;
          if (Math.abs(newY - lastYRef.current) > 0.5) {
            lastYRef.current = newY;
            pluginRef.current?.updatePosition({ x: r.left, y: newY, width: r.width, height: r.height });
            if (r.bottom < 0 || r.top > window.innerHeight) {
              pluginRef.current?.hide();
            } else {
              pluginRef.current?.show();
            }
          }
          rafRef.current = requestAnimationFrame(sync);
        };
        rafRef.current = requestAnimationFrame(sync);
      } catch {}
    };

    init();
    return () => {
      destroyed = true;
      cancelAnimationFrame(rafRef.current);
      if (adLoadedRef.current) pluginRef.current?.destroy();
    };
  }, []);

  // Placeholder che riserva lo spazio nel feed — stessa altezza del NativeAdView
  return <div ref={ref} style={{ height: 290, width: '100%', background: 'transparent' }} />;
}

// ── JES ARC ADV Card ─────────────────────────────────────────────────────────
function AdvArcCard({ arcType, onScopri }: { arcType: 'artisti' | 'aziende'; onScopri: () => void }) {
  const { t } = useLang();
  const img = arcType === 'artisti' ? '/adv-arc-artisti.png' : '/adv-arc-aziende.png';
  return (
    <div className="adv-card">
      <div style={{ display: 'flex' }}>
        <div className="adv-badge">
          <svg width="11" height="11" fill="none" stroke="#888" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          <span className="adv-badge-text">{t('adv_sponsored')}</span>
        </div>
      </div>
      <img className="adv-img" src={img} alt="JES ARC" loading="lazy" />
      <div className="adv-footer">
        <div className="adv-link-btn" style={{ cursor: 'pointer' }} onClick={onScopri}>
          <span className="adv-link-text">Scopri di più</span>
          <svg width="14" height="14" fill="none" stroke="white" strokeWidth="2.5" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </div>
      </div>
    </div>
  );
}

// ── JES ARC Modal ─────────────────────────────────────────────────────────────
function ArcModal({ arcType, onClose }: { arcType: 'artisti' | 'aziende'; onClose: () => void }) {
  const isArtisti = arcType === 'artisti';
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(0,0,0,0.4)' }} onClick={onClose}>
      <div style={{ background: '#fff', borderRadius: '24px 24px 0 0', padding: '32px 24px 48px', width: '100%', maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div style={{ width: 40, height: 4, background: '#EEE', borderRadius: 2, margin: '0 auto 24px' }} />
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: '#FEF0E9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <svg width="32" height="32" fill="none" stroke={ORANGE} strokeWidth="1.8" viewBox="0 0 24 24">
              {isArtisti
                ? <><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/></>
                : <><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/></>
              }
            </svg>
          </div>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 22, color: '#111', marginBottom: 8 }}>
            JES ARC {isArtisti ? 'Artisti' : 'Aziende'}
          </h2>
          <p style={{ fontFamily: 'var(--font-body)', fontSize: 15, color: '#666', lineHeight: 1.6, marginBottom: 8 }}>
            {isArtisti
              ? 'Un consulente JES ti aiuta gratuitamente a valorizzare la tua arte e far crescere il tuo profilo.'
              : 'Un consulente JES ti supporta gratuitamente nella promozione della tua azienda o galleria sulla piattaforma.'}
          </p>
          <p style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: '#AAA', marginBottom: 28 }}>
            Scrivi una mail — ti risponderemo al più presto.
          </p>
        </div>
        <button
          onClick={() => { window.location.href = 'mailto:jes.socialdellemozioni@gmail.com'; }}
          style={{ width: '100%', background: ORANGE, color: '#fff', border: 'none', borderRadius: 16, padding: '16px', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <svg width="18" height="18" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
          Contatta
        </button>
        <button onClick={onClose} style={{ width: '100%', background: 'transparent', border: 'none', color: '#AAA', fontFamily: 'var(--font-body)', fontSize: 14, marginTop: 12, cursor: 'pointer', padding: 8 }}>
          Chiudi
        </button>
      </div>
    </div>
  );
}

// ── Home Screen ───────────────────────────────────────────────────────────────
function HomePageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
const { t, lang } = useLang();
  const tl = (k: string) => T[lang][k] ?? T['en'][k] ?? k;
  const fmtTime = (iso: string) => formatTimeAgo(iso, tl('groups_now'), tl('notif_mins_ago'), tl('notif_hours_ago'), tl('time_d_ago'));


  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserAvatar, setCurrentUserAvatar] = useState<string | null>(null);
  const [myUsername, setMyUsername] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userType, setUserType] = useState<string | null>(null);
  const [arcModalType, setArcModalType] = useState<'artisti' | 'aziende' | null>(null);
  const [hasUnread, setHasUnread] = useState(false);
  const [showInterests, setShowInterests] = useState(false);
  const [myDbId, setMyDbId] = useState<string | null>(null);
  const [categoryScores, setCategoryScores] = useState<Record<string, number> | null>(null);
  const [interests, setInterests] = useState<string[] | null>(null);
  const [algoActive, setAlgoActive] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    import('@capacitor/core').then(({ Capacitor }) => {
      setIsNative(Capacitor.isNativePlatform());
      setIsAndroid(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android');
    }).catch(() => {});
  }, []);

  const handleLiked = useCallback((groupName: string) => {
    if (!myDbId || !groupName) return;
    setCategoryScores(prev => {
      const updated = { ...(prev || {}), [groupName]: ((prev || {})[groupName] || 0) + 1 };
      supabase.from('users').update({ category_scores: updated }).eq('id', myDbId);
      return updated;
    });
  }, [myDbId]);

  const FOLLOW_KEY = 'jes_following_ids';
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const stored = localStorage.getItem(FOLLOW_KEY);
      if (stored) setFollowingIds(new Set(JSON.parse(stored)));
    } catch {}
  }, []);
  const updateFollowingIds = useCallback((updater: (prev: Set<string>) => Set<string>) => {
    setFollowingIds(prev => {
      const next = updater(prev);
      try { localStorage.setItem(FOLLOW_KEY, JSON.stringify([...next])); } catch {}
      return next;
    });
  }, []);
  const feedScrollRef = useRef<HTMLDivElement>(null);
  const pullStartY = useRef<number>(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);

  const [dbPosts, setDbPosts] = useState<any[]>([]);
  const [groupPosts, setGroupPosts] = useState<any[]>([]);
  const [stories, setStories] = useState<UserStoryGroup[]>([]);
  const [feedPage, setFeedPage] = useState(0);
  const [hasMorePosts, setHasMorePosts] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE_SIZE = 30;

  const [storyVisible, setStoryVisible] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);

  const [commentsVisible, setCommentsVisible] = useState(false);
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [commentsAuthorId, setCommentsAuthorId] = useState<string | null>(null);

  const [imageViewerUrl, setImageViewerUrl] = useState<string | null>(null);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);

  const [searchVisible, setSearchVisible] = useState(false);
  const [notifVisible, setNotifVisible] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [profileTargetUserId, setProfileTargetUserId] = useState<string | undefined>();
  const [chatVisible, setChatVisible] = useState(false);
  const [chatOpenWith, setChatOpenWith] = useState<{ userId: string; name: string; avatar: string | null } | null>(null);
  const [groupsVisible, setGroupsVisible] = useState(false);
  const [groupsInitialId, setGroupsInitialId] = useState<string | undefined>();
  const [createMenuVisible, setCreateMenuVisible] = useState(false);
  const [createPostVisible, setCreatePostVisible] = useState(false);
  const [createTextPostVisible, setCreateTextPostVisible] = useState(false);
  const [createVideoVisible, setCreateVideoVisible] = useState(false);
  const [createStoryVisible, setCreateStoryVisible] = useState(false);
  const [createPollVisible, setCreatePollVisible] = useState(false);
  const [jesPostAuthorId, setJesPostAuthorId] = useState<string | undefined>();
  const [jesStoryAuthorId, setJesStoryAuthorId] = useState<string | undefined>();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 2500); };
  const [showSplash, setShowSplash] = useState(true);
  useEffect(() => { const t = setTimeout(() => setShowSplash(false), 1200); return () => clearTimeout(t); }, []);

  // Android back button: close open modals instead of navigating back
  useEffect(() => {
    if (!isNative) return;
    let listener: any;
    import('@capacitor/app').then(({ App }) => {
      App.addListener('backButton', ({ canGoBack }) => {
        const anyModalOpen = profileVisible || commentsVisible || notifVisible || storyVisible
          || imageViewerVisible || createPostVisible || createTextPostVisible || showInterests
          || createMenuVisible;
        if (anyModalOpen) {
          setProfileVisible(false);
          setCommentsVisible(false);
          setNotifVisible(false);
          setStoryVisible(false);
          setImageViewerVisible(false);
          setCreatePostVisible(false);
          setCreateTextPostVisible(false);
          setShowInterests(false);
          setCreateMenuVisible(false);
        } else if (!canGoBack) {
          App.exitApp();
        }
      }).then(l => { listener = l; });
    }).catch(() => {});
    return () => { listener?.remove(); };
  }, [isNative, profileVisible, commentsVisible, notifVisible, storyVisible, imageViewerVisible, createPostVisible, createTextPostVisible, showInterests, createMenuVisible]);

  const allPosts = useMemo(() => [...groupPosts, ...dbPosts], [groupPosts, dbPosts]);
  const feedData = useMemo(() => buildFeed(allPosts, myUsername, userType, categoryScores, interests, algoActive, isAndroid), [allPosts, myUsername, userType, categoryScores, interests, algoActive, isAndroid]);

  // Apre il profilo di un utente in modo robusto: su web risolve sempre lo username
  // reale dall'id (ignorando eventuali fallback tipo "utente") e naviga a /profile/{username};
  // se manca lo username o siamo su mobile, apre il ProfileModal per id.
  const openUserProfile = async (uid?: string) => {
    if (!uid) return;
    if (!isNative) {
      const { data } = await supabase.from('users').select('username').eq('id', uid).single();
      if (data?.username) { router.push(`/profile/${data.username}`); return; }
    }
    setProfileTargetUserId(uid);
    setProfileVisible(true);
  };

  // Handle jes* query params from admin "Pubblica su JES" flow
  useEffect(() => {
    const jesPost  = searchParams.get('jesPost');
    const jesStory = searchParams.get('jesStory');
    const jesVideo = searchParams.get('jesVideo');
    const jesText  = searchParams.get('jesText');
    const jesPoll  = searchParams.get('jesPoll');
    if (jesPost)  { setJesPostAuthorId(jesPost);   setCreatePostVisible(true); }
    if (jesStory) { setJesStoryAuthorId(jesStory);  setCreateStoryVisible(true); }
    if (jesVideo) { setJesPostAuthorId(jesVideo);   setCreateVideoVisible(true); }
    if (jesText)  { setJesPostAuthorId(jesText);    setCreateTextPostVisible(true); }
    if (jesPoll)  { setJesPostAuthorId(jesPoll);    setCreatePollVisible(true); }
  }, [searchParams]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/'); return; }
      const { data, error } = await supabase.from('users').select('id, avatar_url, role, username, user_type, category_scores').eq('auth_id', user.id).single();
      if (data) {
        setCurrentUserId(data.id);
        setMyDbId(data.id);
        setCurrentUserAvatar(data.avatar_url || null);
        setIsAdmin(data.role === 'admin');
        setMyUsername(data.username || null);
        setUserType(data.user_type || null);
        setCategoryScores(data.category_scores || null);
        setInterests(null);
        initPushNotifications();

        // Handle push notification tap navigation
        const pushNav = localStorage.getItem('jes_push_nav');
        if (pushNav) {
          localStorage.removeItem('jes_push_nav');
          const postMatch = pushNav.match(/^\/post\/([^/]+)$/);
          const profileMatch = pushNav.match(/^\/profile\/([^/]+)$/);
          if (postMatch) {
            const postId = postMatch[1];
            const { data: postData } = await supabase.from('posts').select('user_id').eq('id', postId).single();
            setCommentsPostId(postId);
            setCommentsAuthorId(postData?.user_id ?? null);
            setCommentsVisible(true);
          } else if (profileMatch) {
            const { data: userData } = await supabase.from('users').select('id').eq('username', profileMatch[1]).single();
            if (userData) { setProfileTargetUserId(userData.id); setProfileVisible(true); }
          }
        }

        // Controlla se algoritmo attivo (>500 utenti)
        const { count: userCount } = await supabase.from('users').select('id', { count: 'exact', head: true });
        const algo = (userCount || 0) > 500;
        setAlgoActive(algo);
        if (algo) setShowInterests(false);

        const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', data.id).eq('read', false);
        setHasUnread((count || 0) > 0);

      }
    })();
  }, [router]);


  const CACHE_KEY = 'jes_feed_v1';
  const CACHE_TTL = 5 * 60 * 1000; // 5 minuti

  const mapPosts = useCallback(async (posts: any[], dbUserId: string | null, append: boolean) => {
    const postIds = posts.map((p: any) => p.id);
    const userIds = [...new Set(posts.map((p: any) => p.user_id).filter(Boolean))];
    const [{ data: usersData }, { data: tagsData }, { data: likesData }, { data: commentsData }] =
      await Promise.all([
        supabase.from('users').select('id, username, name, avatar_url, discipline, role').in('id', userIds),
        supabase.from('post_tags').select('post_id, tag').in('post_id', postIds),
        supabase.from('likes').select('post_id, user_id').in('post_id', postIds),
        supabase.from('comments').select('id, post_id').in('post_id', postIds),
      ]);
    const userMap: Record<string, any> = {};
    (usersData || []).forEach((u: any) => { userMap[u.id] = u; });
    const tagsByPost: Record<string, string[]> = {};
    (tagsData || []).forEach((t: any) => { if (!tagsByPost[t.post_id]) tagsByPost[t.post_id] = []; tagsByPost[t.post_id].push(t.tag); });
    const likesByPost: Record<string, string[]> = {};
    (likesData || []).forEach((l: any) => { if (!likesByPost[l.post_id]) likesByPost[l.post_id] = []; likesByPost[l.post_id].push(l.user_id); });
    const commentsByPost: Record<string, number> = {};
    (commentsData || []).forEach((c: any) => { commentsByPost[c.post_id] = (commentsByPost[c.post_id] || 0) + 1; });
    const mapped = posts.map((p: any) => {
      const u = userMap[p.user_id] || {};
      const isValidUrl = (s: any) => typeof s === 'string' && s.startsWith('http');
      let imageUrls: string[] = [];
      if (Array.isArray(p.image_urls)) {
        imageUrls = (p.image_urls as any[]).filter(isValidUrl);
      } else if (typeof p.image_urls === 'string' && (p.image_urls as string).startsWith('{')) {
        imageUrls = (p.image_urls as string).slice(1, -1).split(',').map((s: string) => s.trim().replace(/^"|"$/g, '')).filter(isValidUrl);
      }
      if (imageUrls.length === 0 && isValidUrl(p.image_url)) {
        imageUrls = [p.image_url];
      }
      return {
        type: p.type || 'post', id: p.id, userId: p.user_id,
        pollQuestion: p.poll_question, pollOptions: p.poll_options,
        author: { name: u.name || 'Utente', username: u.username || 'utente', avatarUrl: u.avatar_url || null, discipline: u.discipline || '', role: u.role || null },
        imageUrls, aspectRatio: p.aspect_ratio || 1,
        likesCount: (likesByPost[p.id] || []).length,
        commentsCount: commentsByPost[p.id] || 0,
        viewsCount: p.views_count || 0,
        isLiked: dbUserId ? (likesByPost[p.id] || []).includes(dbUserId) : false,
        currentUserId: dbUserId,
        caption: p.caption || '',
        timeAgo: fmtTime(p.created_at),
        createdAt: p.created_at,
        tags: tagsByPost[p.id] || [],
        groupName: p.group_name || undefined,
        postType: p.post_type || (p.video_url ? 'video' : 'image'),
        textBg: p.text_bg || null,
        textColor: p.text_color || '#FFFFFF',
        textSize: p.text_size || 28,
        textAlign: p.text_align || 'center',
        videoUrl: p.video_url || null,
      };
    });
    if (append) setDbPosts(prev => [...prev, ...mapped]);
    else { setDbPosts(mapped); try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: mapped })); } catch {} }
  }, []);

  const loadDbPosts = useCallback(async () => {
    // Mostra cache subito se fresca (< 5 min)
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const { ts, data } = JSON.parse(raw);
        if (Date.now() - ts < CACHE_TTL) setDbPosts(data);
      }
    } catch {}

    const authResult = await supabase.auth.getUser();
    let dbUserId: string | null = null;
    if (authResult.data.user) {
      const { data: u } = await supabase.from('users').select('id').eq('auth_id', authResult.data.user.id).single();
      dbUserId = u?.id ?? null;
    }

    let blockedIds: string[] = [];
    if (dbUserId) {
      const [{ data: followRows }, { data: blockedRows }] = await Promise.all([
        supabase.from('follows').select('followed_id').eq('follower_id', dbUserId),
        supabase.from('blocked_users').select('blocked_id').eq('blocker_id', dbUserId),
      ]);
      if (followRows) updateFollowingIds(() => new Set(followRows.map((r: any) => r.followed_id)));
      if (blockedRows) blockedIds = blockedRows.map((r: any) => r.blocked_id);
    }

    let postsQuery = supabase.from('posts').select('*').order('created_at', { ascending: false }).range(0, PAGE_SIZE - 1);
    if (blockedIds.length > 0) postsQuery = postsQuery.not('user_id', 'in', `(${blockedIds.join(',')})`);
    const { data: posts, error } = await postsQuery;
    if (error || !posts || posts.length === 0) return;
    setHasMorePosts(posts.length === PAGE_SIZE);
    setFeedPage(1);
    await mapPosts(posts, dbUserId, false);
  }, [mapPosts, updateFollowingIds]);

  const loadMorePosts = useCallback(async () => {
    if (loadingMore || !hasMorePosts) return;
    setLoadingMore(true);
    const authResult = await supabase.auth.getUser();
    let dbUserId: string | null = null;
    if (authResult.data.user) {
      const { data: u } = await supabase.from('users').select('id').eq('auth_id', authResult.data.user.id).single();
      dbUserId = u?.id ?? null;
    }
    let blockedIds: string[] = [];
    if (dbUserId) {
      const { data: blockedRows } = await supabase.from('blocked_users').select('blocked_id').eq('blocker_id', dbUserId);
      if (blockedRows) blockedIds = blockedRows.map((r: any) => r.blocked_id);
    }
    const from = feedPage * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    let moreQuery = supabase.from('posts').select('*').order('created_at', { ascending: false }).range(from, to);
    if (blockedIds.length > 0) moreQuery = moreQuery.not('user_id', 'in', `(${blockedIds.join(',')})`);
    const { data: posts, error } = await moreQuery;
    if (!error && posts && posts.length > 0) {
      await mapPosts(posts, dbUserId, true);
      setFeedPage(prev => prev + 1);
      setHasMorePosts(posts.length === PAGE_SIZE);
    } else {
      setHasMorePosts(false);
    }
    setLoadingMore(false);
  }, [feedPage, hasMorePosts, loadingMore, mapPosts]);

  const loadStories = useCallback(async () => {
    const now = new Date().toISOString();
    supabase.from('stories').delete().lt('expires_at', now).then(() => {});

    // Aggiorna avatar current user con query diretta by id (più affidabile)
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (authUser) {
      const { data: meData } = await supabase.from('users').select('id, username, avatar_url').eq('auth_id', authUser.id).single();
      if (meData?.avatar_url) setCurrentUserAvatar(meData.avatar_url);
      if (meData?.username) setMyUsername(meData.username);
    }

    const { data, error } = await supabase.from('stories').select('*').gt('expires_at', now).order('created_at', { ascending: false }).limit(50);
    if (error || !data || data.length === 0) return;
    const userIds = [...new Set(data.map((s: any) => s.user_id).filter(Boolean))];
    const { data: usersData } = await supabase.from('users').select('id, username, name, avatar_url').in('id', userIds);
    const userMap: Record<string, any> = {};
    (usersData || []).forEach((u: any) => { userMap[u.id] = u; });
    const groupMap: Record<string, UserStoryGroup> = {};
    data.forEach((s: any) => {
      if (!s.user_id) return;
      if (!groupMap[s.user_id]) {
        const u = userMap[s.user_id] || {};
        groupMap[s.user_id] = { userId: s.user_id, username: u.username || tl('user_fallback').toLowerCase(), name: u.name || tl('user_fallback'), avatarUrl: u.avatar_url || null, stories: [] };
      }
      groupMap[s.user_id].stories.push({ id: s.id, imageUrl: s.image_url, timeAgo: fmtTime(s.created_at) });
    });
    setStories(Object.values(groupMap));
  }, []);

  useEffect(() => { loadDbPosts(); loadStories(); }, [loadDbPosts, loadStories]);

  useEffect(() => {
    if (!currentUserId) return;
    const channel = supabase.channel('web:updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, loadDbPosts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, loadDbPosts)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, loadStories)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, (payload: any) => {
        const pid = payload.new?.post_id;
        setDbPosts(prev => prev.map((p: any) => p.id === pid ? { ...p, commentsCount: p.commentsCount + 1 } : p));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${currentUserId}` }, () => setHasUnread(true))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentUserId, loadDbPosts, loadStories]);

  return (
    <div className="shell home-page">
      {toast && (
        <div style={{ position: 'fixed', bottom: 'calc(90px + var(--sab))', left: '50%', transform: 'translateX(-50%)', background: '#111', color: '#fff', padding: '10px 20px', borderRadius: 20, fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, zIndex: 9998, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          {toast}
        </div>
      )}
      {showSplash && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: '#fff',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <img src="/logo.png" alt="JES" style={{ width: 120, height: 120, objectFit: 'contain' }} />
          <span style={{ position: 'absolute', bottom: 48, fontSize: 22, fontWeight: 700, color: '#444', fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'flex', alignItems: 'center', gap: 8 }}>
            art by
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#F07B1D">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </span>
        </div>
      )}
      {/* Header */}
      <header className="home-header">
        <div className="header-side">
          <button className="icon-btn" onClick={() => router.push('/chat')}>
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
          </button>
          <button className="icon-btn" onClick={() => router.push('/search')}>
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
        </div>

        <span style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, color: ORANGE, letterSpacing: -1, cursor: 'pointer' }} onClick={() => feedScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>JES</span>

        <div className="header-side">
          <button className="icon-btn" onClick={() => router.push('/groups')}>
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
          </button>
          <button className="icon-btn" style={{ position: 'relative' }} onClick={() => { setHasUnread(false); if (myDbId) supabase.from('notifications').update({ read: true }).eq('user_id', myDbId).eq('read', false).then(() => {}); router.push('/notifications'); }}>
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
            {hasUnread && <div className="notif-badge" />}
          </button>
        </div>
      </header>

      {/* Feed */}
      <div className="feed-scroll" ref={feedScrollRef} onScroll={e => {
        const el = e.target as HTMLDivElement;
        setShowScrollTop(el.scrollTop > 300);
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 400) loadMorePosts();
      }}
      onTouchStart={e => { pullStartY.current = e.touches[0].clientY; }}
      onTouchEnd={e => {
        const el = feedScrollRef.current;
        if (!el || el.scrollTop > 0 || pullRefreshing) return;
        const dy = e.changedTouches[0].clientY - pullStartY.current;
        if (dy > 70) {
          setPullRefreshing(true);
          Promise.all([loadDbPosts(), loadStories()]).finally(() => setPullRefreshing(false));
        }
      }}>
      {pullRefreshing && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 12 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={ORANGE} strokeWidth="2.5" strokeLinecap="round" style={{ animation: 'spin 0.8s linear infinite' }}>
            <path d="M21 12a9 9 0 11-6.219-8.56"/>
          </svg>
        </div>
      )}
        {/* Stories */}
        <div className="stories-section">
          <p className="stories-label">{t('following')}</p>
          <div className="stories-row">
            <StoryRing id="create" username={myUsername ?? ''} label={t('story_your')} seed={myUsername ?? undefined} avatarUrl={currentUserAvatar} isCustom onPress={() => setCreateStoryVisible(true)} />
            {stories.map((g, idx) => (
              <StoryRing key={g.userId} id={g.userId} username={g.username} avatarUrl={g.avatarUrl} hasUnwatched
                onPress={() => { setActiveStoryIndex(idx); setStoryVisible(true); }} />
            ))}
          </div>
        </div>

        {/* Posts */}
        {feedData.length === 0 && (
          <div className="spinner" style={{ marginTop: 60 }}><div className="spin" /></div>
        )}
        {feedData.map(item => {
          if (item.type === 'adv') return <AdvCard key={item.id} imageUrl={item.imageUrl} url={item.url} />;
          if (item.type === 'adv_admob') return <AdvAdMobCard key={item.id} />;
          if (item.type === 'adv_arc') return <AdvArcCard key={item.id} arcType={item.arcType} onScopri={() => setArcModalType(item.arcType)} />;
          if (item.type === 'poll') return (
            <FeedPoll
              key={item.id}
              postId={item.id}
              question={item.pollQuestion}
              initialOptions={item.pollOptions || []}
              initialTotalVotes={item.pollOptions?.reduce((acc: number, o: any) => acc + (o.votes || 0), 0) || 0}
              currentUserId={currentUserId}
              postUserId={item.userId}
              isAdmin={isAdmin}
              onDelete={() => setDbPosts(prev => prev.filter(p => p.id !== item.id))}
            />
          );
          return (
            <PostCard
              key={item.id} post={item}
              currentUserAvatar={currentUserAvatar}
              currentUsername={myUsername}
              onComment={() => { setCommentsPostId(item.id); setCommentsAuthorId(item.userId); setCommentsVisible(true); }}
              onUserPress={(uid) => { openUserProfile(uid); }}
              onDelete={() => setDbPosts(prev => prev.filter(p => p.id !== item.id))}
              onBlock={(uid) => { setDbPosts(prev => prev.filter(p => p.userId !== uid)); setStories(prev => prev.filter(s => s.userId !== uid)); }}
              isAdmin={isAdmin}
              onImagePress={(url) => { setImageViewerUrl(url); setImageViewerVisible(true); }}
              isFollowingAuthor={item.userId ? followingIds.has(item.userId) : false}
              onFollowAuthor={(uid) => updateFollowingIds(prev => new Set([...prev, uid]))}
              onUnfollowAuthor={(uid) => updateFollowingIds(prev => { const s = new Set(prev); s.delete(uid); return s; })}
              onShareToast={() => showToast(t('share_toast'))}
              onLiked={handleLiked}
            />
          );
        })}
        {loadingMore && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '16px 0' }}><div className="spin" /></div>
        )}
      </div>

      {/* Scroll-to-top */}
      {showScrollTop && (
        <button onClick={() => { feedScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }); setShowScrollTop(false); }}
          style={{ position: 'fixed', bottom: 'calc(88px + var(--sab))', left: '50%', transform: 'translateX(-50%)', zIndex: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.92)', border: '1px solid #E0E0E0', boxShadow: '0 2px 8px rgba(0,0,0,0.10)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <svg width="20" height="20" fill="none" stroke="#555" strokeWidth="2.2" viewBox="0 0 24 24"><polyline points="18 15 12 9 6 15"/></svg>
        </button>
      )}

      {/* Bottom Nav */}
      <nav className="bottom-nav">
        <button className="nav-tab" onClick={() => {}}>
          <svg width="26" height="26" fill={ORANGE} viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        </button>
        <button className="nav-tab" onClick={() => setCreateMenuVisible(true)}>
          <div className="create-circle">
            <svg width="28" height="28" fill="none" stroke="white" strokeWidth="2.5" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </div>
        </button>
        <button className="nav-tab" onClick={() => { if (isNative) { setProfileTargetUserId(undefined); setProfileVisible(true); } else if (myUsername) { router.push(`/profile/${myUsername}`); } else { router.push('/settings'); } }}>
          <svg width="26" height="26" fill="none" stroke="#AAAAAA" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </button>
      </nav>


      {/* Modals */}
      <ImageViewerModal imageUrl={imageViewerUrl} visible={imageViewerVisible} onClose={() => { setImageViewerVisible(false); setImageViewerUrl(null); }} />
      {arcModalType && <ArcModal arcType={arcModalType} onClose={() => setArcModalType(null)} />}
      {showInterests && myDbId && (
        <InterestsModal
          userId={myDbId}
          onDone={() => {
            setShowInterests(false);
            supabase.from('users').select('category_scores, categories').eq('id', myDbId).single().then(({ data }) => {
              if (data) { setCategoryScores(data.category_scores || null); }
            });
          }}
        />
      )}
      <StoryViewer
        groups={stories}
        initialGroupIndex={activeStoryIndex}
        visible={storyVisible}
        onClose={() => setStoryVisible(false)}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
        onStoryDeleted={(deletedId) => {
          setStories(prev => prev.map(g => ({
            ...g,
            stories: g.stories.filter(s => s.id !== deletedId),
          })).filter(g => g.stories.length > 0));
        }}
        onUserPress={(uid) => { setStoryVisible(false); openUserProfile(uid); }}
      />
      <CommentsModal visible={commentsVisible} postId={commentsPostId} postAuthorId={commentsAuthorId} onClose={() => { setCommentsVisible(false); setCommentsPostId(null); setCommentsAuthorId(null); }}
        onUserPress={(uid) => { setCommentsVisible(false); openUserProfile(uid); }} />
      <SearchModal visible={searchVisible} onClose={() => setSearchVisible(false)}
        onUserPress={uid => { openUserProfile(uid); }}
        onGroupPress={gid => { setGroupsInitialId(gid); setGroupsVisible(true); }}
        onPostPress={(_, url) => { setImageViewerUrl(url); setImageViewerVisible(true); }} />
      <NotificationsModal
        visible={notifVisible}
        onClose={() => setNotifVisible(false)}
        onOpenProfile={uid => { setNotifVisible(false); openUserProfile(uid); }}
        onOpenPost={async postId => {
          setNotifVisible(false);
          const { data: pd } = await supabase.from('posts').select('user_id').eq('id', postId).single();
          setCommentsPostId(postId);
          setCommentsAuthorId(pd?.user_id ?? null);
          setCommentsVisible(true);
        }}
      />
      {/* Note: chat/search/notifications/settings now have dedicated URL routes */}
      <ProfileModal visible={profileVisible} targetUserId={profileTargetUserId}
        onClose={() => { setProfileVisible(false); setProfileTargetUserId(undefined); }}
        onMessagePress={(uid, name, avatar) => { setProfileVisible(false); router.push(`/chat?with=${uid}&name=${encodeURIComponent(name)}&avatar=${encodeURIComponent(avatar ?? '')}`); }}
        onRequestViewUser={uid => setProfileTargetUserId(uid)}
        onPostAsJes={(jesId, type) => {
          if (type === 'post') setJesPostAuthorId(jesId);
          else setJesStoryAuthorId(jesId);
          setProfileVisible(false);
          setTimeout(() => { if (type === 'post') setCreatePostVisible(true); else setCreateStoryVisible(true); }, 700);
        }}
      />
      <ChatModal visible={chatVisible} openWithUserId={chatOpenWith?.userId} openWithName={chatOpenWith?.name} openWithAvatar={chatOpenWith?.avatar} onClose={() => { setChatVisible(false); setChatOpenWith(null); }} onUserPress={(uid) => { setChatVisible(false); openUserProfile(uid); }} />
      <GroupsModal visible={groupsVisible} initialGroupId={groupsInitialId}
        onClose={() => { setGroupsVisible(false); setGroupsInitialId(undefined); }}
        onPostPublished={(post: any) => setGroupPosts(prev => [post, ...prev])} />
      <CreateMenuModal visible={createMenuVisible} onClose={() => setCreateMenuVisible(false)}
        onPost={() => setCreatePostVisible(true)}
        onTextPost={() => setCreateTextPostVisible(true)}
        onVideo={() => setCreateVideoVisible(true)}
        onStory={() => setCreateStoryVisible(true)}
        onPoll={() => { setCreateMenuVisible(false); setCreatePollVisible(true); }} />
      <CreateTextPostModal visible={createTextPostVisible} onClose={() => { setCreateTextPostVisible(false); setJesPostAuthorId(undefined); }} onPublished={loadDbPosts} authorUserId={jesPostAuthorId} />
      <CreateVideoModal visible={createVideoVisible} onClose={() => { setCreateVideoVisible(false); setJesPostAuthorId(undefined); }} onPublished={loadDbPosts} authorUserId={jesPostAuthorId} />
      <CreatePostModal visible={createPostVisible} authorUserId={jesPostAuthorId}
        onClose={() => { setCreatePostVisible(false); setJesPostAuthorId(undefined); }} onPublished={loadDbPosts} />
      <CreateStoryModal visible={createStoryVisible} onClose={() => { setCreateStoryVisible(false); setJesStoryAuthorId(undefined); }} onPublished={loadStories} authorUserId={jesStoryAuthorId} />
      <CreatePollModal visible={createPollVisible} onClose={() => { setCreatePollVisible(false); setJesPostAuthorId(undefined); }} authorUserId={jesPostAuthorId} />

    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#fff' }} />}>
      <HomePageInner />
    </Suspense>
  );
}
