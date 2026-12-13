import { useEffect, useState } from 'react';

// Prescription photos are private, so we fetch them with the login token
// (a plain <img src> cannot send the Authorization header).
export default function AuthImage({ src, alt, className }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl, cancelled = false;
    setUrl(null); setFailed(false);
    fetch(src, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((b) => { if (!cancelled) { objectUrl = URL.createObjectURL(b); setUrl(objectUrl); } })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src]);

  if (failed) return <p className="p-6 text-center text-ink/60">The image could not be loaded.</p>;
  if (!url) return <div className="h-64 animate-pulse rounded-2xl bg-ink/10" />;
  return <img src={url} alt={alt} className={className} />;
}
