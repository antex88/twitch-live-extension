import { formatUptime, formatViewers } from '@/lib/format';
import { buildThumbnailUrl, channelUrl } from '@/lib/twitch/urls';
import type { LiveStream } from '@/lib/types';

interface Props {
  stream: LiveStream;
  now: number;
}

/** Kompakt, vízszintes kártya: bal oldalon 16:9 thumbnail, jobb oldalon az adatok. */
export function StreamCard({ stream, now }: Props) {
  const url = channelUrl(stream.userLogin);
  return (
    <a className="card" href={url} target="_blank" rel="noreferrer" aria-label={`${stream.userName} adásának megnyitása`}>
      <div className="card__thumb">
        {/* 2× felbontás az éles megjelenítéshez (176 px széles helyen) */}
        <img src={buildThumbnailUrl(stream.thumbnailUrl, 352, 198, now)} alt="" loading="lazy" decoding="async" />
        <span className="badge badge--live">LIVE</span>
      </div>
      <div className="card__body">
        <div className="card__head">
          <img className="avatar" src={stream.profileImageUrl} alt="" width={28} height={28} />
          <div className="card__name" title={stream.userName}>
            {stream.userName}
          </div>
        </div>
        <div className="card__title" title={stream.title}>
          {stream.title}
        </div>
        <div className="card__meta">
          <span className="viewers" title={`${stream.viewerCount} néző`}>
            <span className="dot" aria-hidden /> {formatViewers(stream.viewerCount)} néző
          </span>
          <span className="uptime">{formatUptime(stream.startedAt, now)}</span>
          {stream.gameName && (
            <span className="chip" title={stream.gameName}>
              {stream.gameName}
            </span>
          )}
        </div>
      </div>
    </a>
  );
}
