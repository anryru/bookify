import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { connectBookmarkSocket } from '../services/bookmarkSocket';

const FALLBACK_POLL_MS = 15000;

/**
 * Keeps bookmarks fresh while the bookmarks tab is open. Socket.IO is the
 * primary transport; a visibility-aware fallback poll covers older servers or
 * websocket connections blocked by a reverse proxy.
 */
export function useBookmarkSync(active: boolean): void {
  const { client } = useAuth();
  const { applyBookmarks, refreshBookmarks } = useLibrary();

  useEffect(() => {
    if (!active || !client) return;

    const controller = new AbortController();
    let connected = false;
    let cleanupSocket: (() => void) | null = null;

    const refresh = () => {
      if (!controller.signal.aborted) {
        void refreshBookmarks(controller.signal);
      }
    };

    refresh();
    cleanupSocket = connectBookmarkSocket({
      serverUrl: client.serverUrl,
      authToken: client.authToken,
      onConnectionChange: (nextConnected) => {
        connected = nextConnected;
        if (nextConnected) {
          // Pick up anything missed while the socket was reconnecting.
          refresh();
        }
      },
      onUserUpdated: (user) => {
        applyBookmarks(user.bookmarks);
      },
    });

    const poll = () => {
      if (connected || document.visibilityState === 'hidden') return;
      refresh();
    };
    const interval = window.setInterval(poll, FALLBACK_POLL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') poll();
    };
    const onFocus = () => {
      if (!connected) refresh();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      cleanupSocket?.();
      controller.abort();
    };
  }, [active, client, applyBookmarks, refreshBookmarks]);
}
