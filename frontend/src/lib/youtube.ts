const YOUTUBE_VIDEO_ID = /^[\w-]{11}$/;

export function getYouTubeEmbedUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' || url.username || url.password) return null;

  const host = url.hostname.toLowerCase();
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0] || null;
  } else if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v');
    } else if (['embed', 'live', 'shorts'].includes(parts[0])) {
      videoId = parts[1] || null;
    }
  }

  if (!videoId || !YOUTUBE_VIDEO_ID.test(videoId)) return null;
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}
