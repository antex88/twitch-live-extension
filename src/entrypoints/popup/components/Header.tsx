import { formatRelative } from '@/lib/format';
import type { ConnectionStatus } from '@/lib/types';

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  mock: 'Mock adatok',
  connected: 'Twitch csatlakoztatva',
  unauthenticated: 'Nincs bejelentkezve',
  error: 'Kapcsolódási hiba',
};

interface Props {
  liveCount: number | null;
  status: ConnectionStatus | null;
  lastCheckedAt: number | null;
  now: number;
  refreshing: boolean;
  onRefresh: () => void;
}

export function Header({ liveCount, status, lastCheckedAt, now, refreshing, onRefresh }: Props) {
  return (
    <header className="header">
      <div className="header__top">
        <h1 className="header__title">
          Élő most
          {liveCount !== null && <span className="count">{liveCount}</span>}
        </h1>
        <button
          type="button"
          className={`icon-btn${refreshing ? ' is-spinning' : ''}`}
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="Frissítés"
          title="Frissítés"
        >
          ↻
        </button>
      </div>
      <div className="header__meta">
        {status && (
          <span className={`status status--${status}`}>
            <span className="status__dot" aria-hidden />
            {STATUS_LABEL[status]}
          </span>
        )}
        {lastCheckedAt !== null && (
          <span className="muted">Frissítve: {formatRelative(lastCheckedAt, now)}</span>
        )}
      </div>
    </header>
  );
}
