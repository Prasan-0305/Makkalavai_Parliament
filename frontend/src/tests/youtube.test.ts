import { describe, expect, it } from 'vitest';
import { getYouTubeEmbedUrl } from '../lib/youtube';

describe('YouTube live video embed URLs', () => {
  it('converts supported YouTube video links to privacy-enhanced embed URLs', () => {
    expect(getYouTubeEmbedUrl('https://www.youtube.com/watch?v=abcdefghijk')).toBe(
      'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0'
    );
    expect(getYouTubeEmbedUrl('https://youtu.be/abcdefghijk')).toBe(
      'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0'
    );
    expect(getYouTubeEmbedUrl('https://www.youtube.com/live/abcdefghijk')).toBe(
      'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0'
    );
  });

  it('rejects non-YouTube, insecure, invalid, and channel-only URLs', () => {
    expect(getYouTubeEmbedUrl('https://example.com/watch?v=abcdefghijk')).toBeNull();
    expect(getYouTubeEmbedUrl('http://www.youtube.com/watch?v=abcdefghijk')).toBeNull();
    expect(getYouTubeEmbedUrl('https://www.youtube.com/@Sansad_TV/live')).toBeNull();
    expect(getYouTubeEmbedUrl('https://www.youtube.com/watch?v=short')).toBeNull();
  });
});
