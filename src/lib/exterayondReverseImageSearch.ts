/**
 * Reverse image search URL builders (`ReverseImageSearch`).
 *
 * Browser-only: opens the selected engine in a new tab with `noopener,noreferrer`.
 * For images served from public HTTPS URLs, passes the URL directly. For private
 * Telegram blobs without a public URL, opens the engine's upload page.
 */

export type ReverseImageEngine = 'google' | 'yandex' | 'bing' | 'tineye';

export interface ReverseImageEngineMeta {
  id: ReverseImageEngine;
  name: string;
  uploadUrl: string;
  buildUrl: (publicImageUrl: string) => string;
}

export const REVERSE_IMAGE_ENGINES: readonly ReverseImageEngineMeta[] = [
  {
    id: 'google',
    name: 'Google Lens',
    uploadUrl: 'https://lens.google.com/',
    buildUrl: (url) => `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(url)}`
  },
  {
    id: 'yandex',
    name: 'Yandex Images',
    uploadUrl: 'https://yandex.com/images/',
    buildUrl: (url) => `https://yandex.com/images/search?rpt=imageview&url=${encodeURIComponent(url)}`
  },
  {
    id: 'bing',
    name: 'Bing Visual Search',
    uploadUrl: 'https://www.bing.com/visualsearch',
    buildUrl: (url) => `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${encodeURIComponent(url)}`
  },
  {
    id: 'tineye',
    name: 'TinEye',
    uploadUrl: 'https://tineye.com/',
    buildUrl: (url) => `https://tineye.com/search?url=${encodeURIComponent(url)}`
  }
];

export const getReverseImageSearchUrl = (
  engine: ReverseImageEngine,
  imageUrl?: string
): string => {
  const meta = REVERSE_IMAGE_ENGINES.find((item) => item.id === engine) ?? REVERSE_IMAGE_ENGINES[0];
  if(imageUrl && /^https?:\/\//i.test(imageUrl)) {
    return meta.buildUrl(imageUrl);
  }
  return meta.uploadUrl;
};

export const openReverseImageSearch = (
  engine: ReverseImageEngine,
  imageUrl?: string
): void => {
  if(typeof window === 'undefined') return;
  const target = getReverseImageSearchUrl(engine, imageUrl);
  window.open(target, '_blank', 'noopener,noreferrer');
};
