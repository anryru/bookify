import { io } from 'socket.io-client';
import type { User } from '../types/abs';

export interface BookmarkSocketOptions {
  serverUrl: string;
  authToken: string;
  onUserUpdated: (user: User) => void;
  onConnectionChange?: (connected: boolean) => void;
  onInvalidToken?: () => void;
}

/**
 * Subscribes to Audiobookshelf's authenticated user events. Bookmark changes
 * are broadcast as `user_updated` on the user's socket channel.
 */
export function connectBookmarkSocket({
  serverUrl,
  authToken,
  onUserUpdated,
  onConnectionChange,
  onInvalidToken,
}: BookmarkSocketOptions): () => void {
  const socket = io(serverUrl, {
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  const authenticate = () => {
    socket.emit('auth', authToken);
  };
  const handleConnect = () => {
    authenticate();
  };
  const handleInit = () => {
    onConnectionChange?.(true);
  };
  const handleDisconnect = () => {
    onConnectionChange?.(false);
  };
  const handleInvalidToken = () => {
    onConnectionChange?.(false);
    onInvalidToken?.();
  };
  const handleUserUpdated = (user: User) => {
    if (user && Array.isArray(user.bookmarks)) {
      onUserUpdated(user);
    }
  };

  socket.on('connect', handleConnect);
  socket.on('init', handleInit);
  socket.on('disconnect', handleDisconnect);
  socket.on('connect_error', handleDisconnect);
  socket.on('invalid_token', handleInvalidToken);
  socket.on('user_updated', handleUserUpdated);

  return () => {
    socket.off('connect', handleConnect);
    socket.off('init', handleInit);
    socket.off('disconnect', handleDisconnect);
    socket.off('connect_error', handleDisconnect);
    socket.off('invalid_token', handleInvalidToken);
    socket.off('user_updated', handleUserUpdated);
    socket.disconnect();
    onConnectionChange?.(false);
  };
}
