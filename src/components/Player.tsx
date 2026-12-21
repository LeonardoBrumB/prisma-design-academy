function youtubeId(u: string) {
  try {
    const x = new URL(u);
    if (x.hostname === "youtu.be") return /^[\w-]{6,20}$/.test(x.pathname.slice(1)) ? x.pathname.slice(1) : null;
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(x.hostname)) {
      const id = x.searchParams.get("v") ?? (x.pathname.startsWith("/embed/") ? x.pathname.split("/")[2] : null);
      return id && /^[\w-]{6,20}$/.test(id) ? id : null; // so o formato real de ID do YouTube
    }
  } catch {}
  return null;
}

export default function Player({ url, title }: { url: string; title: string }) {
  const yt = youtubeId(url);
  return (
    <div className="overflow-hidden rounded-3xl border-2 border-ink bg-ink shadow-[8px_8px_0_var(--blue)]">
      {yt ? (
        <iframe className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}`} title={title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />
      ) : (
        <video className="aspect-video w-full" src={url} controls preload="metadata" aria-label={title} />
      )}
    </div>
  );
}

export function Stars({ value, size = "text-base" }: { value: number | null; size?: string }) {
  if (value == null) return <span className="text-soft">no ratings</span>;
  return <span className={`font-bold ${size}`} aria-label={`Average rating ${value.toFixed(1)} out of 5`}>★ {value.toFixed(1)}</span>;
}
