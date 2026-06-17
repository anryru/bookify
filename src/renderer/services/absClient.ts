import type {
  User,
  Library,
  LibraryItem,
  MediaProgress,
  AudioBookmark,
  LoginResponse,
  PlayResponse,
  Series,
  Collection,
  Author,
  Narrator,
} from '../types/abs';

export interface ListeningStats {
  totalTime: number;
  items: Record<string, {
    id: string;
    timeListening: number;
    mediaMetadata: {
      title: string;
      subtitle?: string;
      authors: { id: string; name: string }[];
      narrators: string[];
      series: { id: string; name: string; sequence?: string }[];
      genres: string[];
      publishedYear?: string;
    };
  }>;
  days: Record<string, number>;
  dayOfWeek: Record<string, number>;
  today: number;
  recentSessions: ListeningSession[];
}

export interface ListeningSession {
  id: string;
  libraryItemId: string;
  displayTitle: string;
  displayAuthor: string;
  coverPath: string;
  duration: number;
  timeListening: number;
  startTime: number;
  currentTime: number;
  startedAt: number;
  updatedAt: number;
  date: string;
  dayOfWeek: string;
  mediaPlayer: string;
  deviceInfo: {
    browserName: string;
    osName: string;
    deviceName: string;
  };
}
import { debug } from '../utils/debug';

export class ABSClient {
  private baseUrl: string;
  private token: string;

  constructor(baseUrl: string, token: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
  }

  get serverUrl(): string {
    return this.baseUrl;
  }

  get authToken(): string {
    return this.token;
  }

  private async request<T>(path: string, options: RequestInit = {}, timeoutMs = 15000): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      if (response.status === 401) {
        throw new Error('Unauthorized');
      }

      if (!response.ok) {
        let body = '';
        try {
          body = await response.text();
        } catch {
          // ignore text read failure
        }
        throw new Error(`HTTP ${response.status}: ${body}`);
      }

      return response.json() as Promise<T>;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error(`Request timeout after ${timeoutMs}ms: ${path}`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async login(username: string, password: string): Promise<LoginResponse> {
    // Login does not use the bearer token — override headers
    const url = `${this.baseUrl}/login`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      let body = '';
      try {
        body = await response.text();
      } catch {
        // ignore
      }
      throw new Error(`HTTP ${response.status}: ${body}`);
    }

    return response.json() as Promise<LoginResponse>;
  }

  async authorize(): Promise<{ user: User }> {
    return this.request<{ user: User }>('/api/authorize', { method: 'POST' });
  }

  async getMe(): Promise<User> {
    return this.request<User>('/api/me');
  }

  async getLibraries(): Promise<Library[]> {
    const res = await this.request<{ libraries: Library[] }>('/api/libraries');
    return res.libraries;
  }

  async getLibraryItems(
    libraryId: string,
    options?: { limit?: number; offset?: number }
  ): Promise<{ items: LibraryItem[]; total: number }> {
    const params = new URLSearchParams();
    if (options?.limit != null) params.set('limit', String(options.limit));
    if (options?.offset != null) params.set('offset', String(options.offset));
    const query = params.toString();
    const res = await this.request<{ results: LibraryItem[]; total?: number }>(
      `/api/libraries/${libraryId}/items${query ? '?' + query : '?limit=1000'}`
    );
    return { items: res.results, total: res.total ?? res.results.length };
  }

  async getItem(itemId: string): Promise<LibraryItem> {
    return this.request<LibraryItem>(`/api/items/${itemId}`);
  }

  getItemCoverUrl(itemId: string, width = 400): string {
    return `${this.baseUrl}/api/items/${itemId}/cover?width=${width}&token=${this.token}`;
  }


  async playItem(
    itemId: string,
    options?: {
      forceDirectPlay?: boolean;
      forceTranscode?: boolean;
    }
  ): Promise<PlayResponse> {
    const body = {
      deviceId: 'bookplayer-desktop',
      clientName: 'BookPlayer',
      clientVersion: '0.1.0',
      mediaPlayer: 'html5',
      forceDirectPlay: options?.forceDirectPlay ?? false,
      forceTranscode: options?.forceTranscode ?? false,
      supportedMimeTypes: [
        'audio/mp3',
        'audio/m4b',
        'audio/m4a',
        'audio/ogg',
        'audio/flac',
        'audio/aac',
        'audio/mpeg',
        'audio/mp4',
      ],
    };

    return this.request<PlayResponse>(`/api/items/${itemId}/play`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async syncSession(
    sessionId: string,
    data: { currentTime: number; timeListened: number; duration: number }
  ): Promise<void> {
    await this.request(`/api/session/${sessionId}/sync`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, 5000);
  }

  async closeSession(
    sessionId: string,
    data: { currentTime: number; timeListened: number }
  ): Promise<void> {
    await this.request(`/api/session/${sessionId}/close`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, 5000);
  }

  async getProgress(libraryItemId: string): Promise<MediaProgress | null> {
    try {
      return await this.request<MediaProgress>(
        `/api/me/progress/${libraryItemId}`
      );
    } catch {
      return null;
    }
  }

  async getInProgressItems(limit = 25): Promise<LibraryItem[]> {
    const res = await this.request<{ libraryItems: LibraryItem[] }>(
      `/api/me/items-in-progress?limit=${limit}`
    );
    return res.libraryItems;
  }

  async createBookmark(
    libraryItemId: string,
    time: number,
    title: string
  ): Promise<AudioBookmark> {
    return this.request<AudioBookmark>(
      `/api/me/item/${libraryItemId}/bookmark`,
      {
        method: 'POST',
        body: JSON.stringify({ time, title }),
      }
    );
  }

  async deleteBookmark(
    libraryItemId: string,
    time: number
  ): Promise<void> {
    await this.request(`/api/me/item/${libraryItemId}/bookmark/${time}`, {
      method: 'DELETE',
    });
  }

  async getSeries(libraryId: string): Promise<Series[]> {
    try {
      const res = await this.request<{ results: Series[] }>(
        `/api/libraries/${libraryId}/series?limit=1000`
      );
      return res.results;
    } catch (err) {
      debug(`getSeries failed for library ${libraryId}:`, err);
      return [];
    }
  }

  async getCollections(libraryId?: string): Promise<Collection[]> {
    try {
      const path = libraryId
        ? `/api/libraries/${libraryId}/collections?limit=1000`
        : '/api/collections?limit=1000';
      const res = await this.request<{ results: Collection[] }>(path);
      return res.results;
    } catch (err) {
      debug(`getCollections failed:`, err);
      return [];
    }
  }

  async getAuthors(libraryId: string): Promise<Author[]> {
    try {
      const res = await this.request<{ authors: Author[] }>(
        `/api/libraries/${libraryId}/authors`
      );
      return res.authors;
    } catch (err) {
      debug(`getAuthors failed for library ${libraryId}:`, err);
      return [];
    }
  }

  async getNarrators(libraryId: string): Promise<Narrator[]> {
    try {
      const res = await this.request<{ narrators: Narrator[] }>(
        `/api/libraries/${libraryId}/narrators`
      );
      return res.narrators;
    } catch (err) {
      debug(`getNarrators failed for library ${libraryId}:`, err);
      return [];
    }
  }

  getAuthorImageUrl(authorId: string, ts?: number): string {
    const baseUrl = this.baseUrl.replace(/\/+$/, '');
    return `${baseUrl}/api/authors/${authorId}/image${ts ? `?ts=${ts}` : ''}`;
  }

  async getListeningStats(): Promise<ListeningStats> {
    return this.request<ListeningStats>('/api/me/listening-stats', {}, 30000);
  }

  async getListeningSessions(itemsPerPage = 10, page = 0): Promise<{
    total: number;
    numPages: number;
    page: number;
    itemsPerPage: number;
    sessions: ListeningSession[];
  }> {
    return this.request(`/api/me/listening-sessions?itemsPerPage=${itemsPerPage}&page=${page}`);
  }

  async downloadItem(itemId: string): Promise<Array<{ name: string; url: string }>> {
    const res = await this.request<{ files: Array<{ name: string; url: string }> }>(
      `/api/items/${itemId}/download`,
      { method: 'POST' }
    );
    return res.files;
  }

  getEbookDownloadUrl(itemId: string): string {
    return `${this.baseUrl}/api/items/${itemId}/ebook?token=${this.token}`;
  }

}
