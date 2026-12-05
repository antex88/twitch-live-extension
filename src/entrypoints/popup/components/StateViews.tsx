interface MessageProps {
  icon: string;
  title: string;
  text?: string;
  action?: { label: string; onClick: () => void; disabled?: boolean };
  tone?: 'neutral' | 'error';
}

export function MessageState({ icon, title, text, action, tone = 'neutral' }: MessageProps) {
  return (
    <div className={`state state--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="state__icon" aria-hidden>
        {icon}
      </div>
      <div className="state__title">{title}</div>
      {text && <p className="state__text">{text}</p>}
      {action && (
        <button type="button" className="btn" onClick={action.onClick} disabled={action.disabled}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export function EmptyState() {
  return (
    <MessageState
      icon="🌙"
      title="Jelenleg egyik követett streamer sem élő."
      text="Szólunk egy értesítéssel, amint valaki adásba kezd."
    />
  );
}

export function LoadingState() {
  return (
    <div className="list" aria-busy="true" aria-label="Betöltés">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="card card--skeleton">
          <div className="card__thumb shimmer" />
          <div className="card__body">
            <div className="card__head">
              <div className="avatar shimmer" />
              <div className="line shimmer" style={{ width: '45%' }} />
            </div>
            <div className="line shimmer" style={{ width: '90%' }} />
            <div className="line shimmer" style={{ width: '60%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
