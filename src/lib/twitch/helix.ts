import type { LiveStream } from '../types';

/** A `GET /helix/streams/followed` válaszának egy eleme. */
export interface HelixStream {
  id: string;
  user_id: string;
  user_login: string;
  user_name: string;
  game_id: string;
  game_name: string;
  type: 'live' | '';
  title: string;
  viewer_count: number;
  started_at: string;
  language: string;
  thumbnail_url: string;
  tags: string[];
  is_mature: boolean;
}

export interface HelixPage<T> {
  data: T[];
  pagination: { cursor?: string };
}

/** A `GET /helix/channels/followed` válaszának egy eleme. */
export interface HelixFollowedChannel {
  broadcaster_id: string;
  broadcaster_login: string;
  broadcaster_name: string;
  followed_at: string;
}

/** A `GET /helix/users` válaszának szükséges mezői (profilképhez). */
export interface HelixUser {
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
}

export function mapHelixStream(stream: HelixStream, profileImageUrl = ''): LiveStream {
  return {
    id: stream.id,
    userId: stream.user_id,
    userLogin: stream.user_login,
    userName: stream.user_name || stream.user_login,
    title: stream.title,
    gameName: stream.game_name,
    viewerCount: stream.viewer_count,
    startedAt: stream.started_at,
    thumbnailUrl: stream.thumbnail_url,
    profileImageUrl,
  };
}
