import type { TwitchUser } from '@/lib/auth/session';

interface Props {
  user: TwitchUser;
  busy: boolean;
  onLogout: () => void;
}

/** A bejelentkezett Twitch-fiók és a kijelentkezés gomb (a lista alján). */
export function AccountBar({ user, busy, onLogout }: Props) {
  return (
    <footer className="account">
      <img className="account__avatar" src={user.profileImageUrl} alt="" width={24} height={24} />
      <span className="account__name">
        Bejelentkezve: <strong>{user.displayName}</strong>
      </span>
      <button type="button" className="link-btn" onClick={onLogout} disabled={busy}>
        Kijelentkezés
      </button>
    </footer>
  );
}
