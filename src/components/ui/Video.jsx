import { useState } from 'react';
import { embedUrl } from '../../lib/promos.js';

// Nothing from YouTube or TikTok downloads until the buyer taps.
export default function Video({ url, title }) {
  const [play, setPlay] = useState(false);
  const src = embedUrl(url);
  if (!src) return <a href={url} target="_blank" rel="noopener noreferrer nofollow">Watch video</a>;
  if (!play) return <button type="button" className="btn btn--secondary" onClick={() => setPlay(true)}>▶ Play video (uses data)</button>;
  return <iframe src={src} title={title} allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen style={{ width: '100%', aspectRatio: src.includes('tiktok') ? '9 / 16' : '16 / 9', border: 0 }} />;
}
