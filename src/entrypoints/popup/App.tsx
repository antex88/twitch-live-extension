import { AccountBar } from './components/AccountBar';
import { Header } from './components/Header';
import { StreamCard } from './components/StreamCard';
import { EmptyState, LoadingState, MessageState } from './components/StateViews';
import { useLiveStreams } from './hooks/useLiveStreams';
import { useTwitchAuth } from './hooks/useTwitchAuth';

export default function App() {
  const { snapshot, loading, refreshing, bridgeError, now, refresh } = useLiveStreams();
  const auth = useTwitchAuth();
  const streams = snapshot?.streams ?? [];
  const onRefresh = () => void refresh();

  let content;
  if (loading) {
    content = <LoadingState />;
  } else if (snapshot?.status === 'unauthenticated') {
    content = (
      <MessageState
        icon="🔑"
        title="Jelentkezz be a Twitch-fiókoddal"
        text="A követett csatornák élő állapotának lekéréséhez csak olvasási jogosultságot kérünk (user:read:follows)."
        action={{
          label: auth.busy ? 'Bejelentkezés folyamatban…' : 'Bejelentkezés Twitch-csel',
          onClick: () => void auth.login(),
          disabled: auth.busy,
        }}
      />
    );
  } else if (streams.length === 0 && (snapshot?.status === 'error' || bridgeError)) {
    content = (
      <MessageState
        icon="⚠️"
        title="Nem sikerült lekérni az élő adásokat"
        text={snapshot?.error ?? bridgeError ?? undefined}
        tone="error"
        action={{ label: 'Újrapróbálás', onClick: onRefresh }}
      />
    );
  } else if (streams.length === 0) {
    content = <EmptyState />;
  } else {
    content = (
      <div className="list">
        {streams.map((s) => (
          <StreamCard key={s.id} stream={s} now={now} />
        ))}
      </div>
    );
  }

  const inlineError = streams.length > 0 ? (snapshot?.error ?? bridgeError) : null;

  return (
    <div className="app">
      <Header
        liveCount={loading ? null : streams.length}
        status={snapshot?.status ?? null}
        lastCheckedAt={snapshot?.lastCheckedAt ?? null}
        now={now}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
      {inlineError && (
        <div className="banner" role="alert">
          Az utolsó frissítés sikertelen – a legutóbbi ismert lista látható. ({inlineError})
        </div>
      )}
      {auth.error && (
        <div className="banner banner--error" role="alert">
          {auth.error}
        </div>
      )}
      <main className="content">{content}</main>
      {auth.user && snapshot?.status !== 'mock' && (
        <AccountBar user={auth.user} busy={auth.busy} onLogout={() => void auth.logout()} />
      )}
      {!auth.configured && (
        <footer className="account account--hint">
          Mock mód: nincs beállítva Twitch Client ID (<code>.env</code> → <code>WXT_TWITCH_CLIENT_ID</code>).
        </footer>
      )}
    </div>
  );
}
