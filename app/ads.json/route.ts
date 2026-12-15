import { AD_COPY, AD_LAYOUT } from '@/lib/adCopy';
import { ALL_SPONSORS } from '@/lib/sponsors';

// Elenco pubblicità letto dalle app Android/iOS: modificando sponsor o testi e pubblicando
// il sito, le app già installate si aggiornano senza passare dagli store.
export const dynamic = 'force-static';

export function GET() {
  return Response.json(
    { sponsors: ALL_SPONSORS, layout: AD_LAYOUT, copy: AD_COPY },
    { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' } },
  );
}
