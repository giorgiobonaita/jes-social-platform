import type { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';
import PostRedirect from './PostRedirect';

export async function generateStaticParams() {
  return [{ id: '_' }];
}

async function getPostOg(id: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const { data: post } = await supabase
    .from('posts')
    .select('image_url, image_urls, caption, user_id')
    .eq('id', id)
    .single();
  if (!post) return null;

  const { data: user } = await supabase
    .from('users')
    .select('name')
    .eq('id', post.user_id)
    .single();

  return { post, userName: user?.name || 'JES' };
}

// Tronca il testo a maxLen caratteri (rispettando i limiti delle anteprime social).
function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 1).trimEnd() + '…';
}

// Converte l'URL pubblico di uno storage Supabase in un URL trasformato:
// 1200x630 (rapporto 1.91:1 richiesto dai social), ritaglio "cover", qualità 75
// -> risolve aspect ratio errato e immagini troppo pesanti nell'anteprima.
function toOgImage(url: string): string {
  if (!url.includes('/storage/v1/object/public/')) return url;
  const transformed = url.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/');
  return `${transformed}?width=1200&height=630&resize=cover&quality=75`;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!id || id === '_') return {};
  try {
    const result = await getPostOg(id);
    if (!result) return {};
    const { post, userName } = result;
    const rawDescription = post.caption || `${userName} su JES Social`;
    const metaDescription = truncate(rawDescription, 160);   // Google ~150-160
    const socialDescription = truncate(rawDescription, 200);  // OG / X
    const rawImage: string = (post.image_url || post.image_urls?.[0] || 'https://jessocial.com/logo.png') as string;
    const imageUrl = toOgImage(rawImage);
    return {
      title: `${userName} su JES Social`,
      description: metaDescription,
      openGraph: {
        title: `${userName} su JES Social`,
        description: socialDescription,
        siteName: 'JES',
        images: [{ url: imageUrl, width: 1200, height: 630, alt: userName }],
      },
      twitter: {
        card: 'summary_large_image',
        title: `${userName} su JES Social`,
        description: socialDescription,
        images: [imageUrl],
      },
    };
  } catch {
    return {};
  }
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostRedirect id={id} />;
}
