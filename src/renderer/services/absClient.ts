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
  AuthorDetails,
  Narrator,
  LibrarySearchResults,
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

  private async request<T>(
    path: string,
    options: RequestInit = {},
    timeoutMs = 15000,
    expectJson = true
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };

    const externalSignal = options.signal ?? undefined;
    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    if (externalSignal?.aborted) {
      controller.abort();
    } else {
      externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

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

      if (response.status === 204) {
        return undefined as T;
      }

      if (!expectJson) {
        try {
          await response.text();
        } catch {
          // ignore body read failure for void endpoints
        }
        return undefined as T;
      }

      const text = await response.text();
      if (!text) {
        return undefined as T;
      }

      try {
        return JSON.parse(text) as T;
      } catch {
        throw new Error(`Invalid JSON response from ${path}`);
      }
    } catch (err) {
      if (controller.signal.aborted) {
        if (externalSignal?.aborted) {
          throw new Error('Request cancelled', { cause: err });
        }
        if (timedOut || (err instanceof DOMException && err.name === 'AbortError')) {
          throw new Error(`Request timeout after ${timeoutMs}ms: ${path}`, { cause: err });
        }
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  }

  private async requestVoid(
    path: string,
    options: RequestInit = {},
    timeoutMs = 15000
  ): Promise<void> {
    await this.request<unknown>(path, options, timeoutMs, false);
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

  async getMe(signal?: AbortSignal): Promise<User> {
    return this.request<User>('/api/me', { signal });
  }

  async getBookmarks(signal?: AbortSignal): Promise<AudioBookmark[]> {
    try {
      const res = await this.request<{ bookmarks: AudioBookmark[] }>('/api/me/bookmarks', { signal });
      return res.bookmarks;
    } catch (error) {
      // Older Audiobookshelf versions do not expose a bookmark-only endpoint.
      if (error instanceof Error && error.message.startsWith('HTTP 404')) {
        const me = await this.getMe(signal);
        return me.bookmarks;
      }
      throw error;
    }
  }

  async getLibraries(signal?: AbortSignal): Promise<Library[]> {
    const res = await this.request<{ libraries: Library[] }>('/api/libraries', { signal });
    return res.libraries;
  }

  async getLibraryItems(
    libraryId: string,
    options?: { limit?: number; offset?: number; filter?: string },
    signal?: AbortSignal
  ): Promise<{ items: LibraryItem[]; total: number }> {
    const limit = options?.limit ?? 1000;
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    // Audiobookshelf paginates with 0-based pages, not with an offset.
    if (options?.offset) {
      params.set('page', String(Math.floor(options.offset / limit)));
    }
    if (options?.filter) {
      params.set('filter', options.filter);
    }
    const query = params.toString();
    const res = await this.request<{ results: LibraryItem[]; total?: number }>(
      `/api/libraries/${libraryId}/items${query ? '?' + query : '?limit=1000'}`,
      { signal }
    );
    return { items: res.results, total: res.total ?? res.results.length };
  }

  async getItem(itemId: string, signal?: AbortSignal): Promise<LibraryItem> {
    return this.request<LibraryItem>(`/api/items/${itemId}`, { signal });
  }

  async searchLibrary(
    libraryId: string,
    query: string,
    limit = 100,
    signal?: AbortSignal
  ): Promise<LibrarySearchResults> {
    const params = new URLSearchParams({
      q: query,
      limit: String(limit),
    });
    return this.request<LibrarySearchResults>(
      `/api/libraries/${libraryId}/search?${params.toString()}`,
      { signal }
    );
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
      deviceId: 'bookify-desktop',
      clientName: 'Bookify',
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
    await this.requestVoid(`/api/session/${sessionId}/sync`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, 5000);
  }

  async closeSession(
    sessionId: string,
    data: { currentTime: number; timeListened: number }
  ): Promise<void> {
    await this.requestVoid(`/api/session/${sessionId}/close`, {
      method: 'POST',
      body: JSON.stringify(data),
    }, 5000);
  }

  async updateProgress(
    libraryItemId: string,
    data: {
      currentTime?: number;
      duration?: number;
      ebookLocation?: string;
      ebookProgress?: number;
    }
  ): Promise<void> {
    await this.requestVoid(`/api/me/progress/${libraryItemId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getProgress(libraryItemId: string, signal?: AbortSignal): Promise<MediaProgress | null> {
    try {
      return await this.request<MediaProgress>(
        `/api/me/progress/${libraryItemId}`,
        { signal }
      );
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('HTTP 404')) {
        return null;
      }
      throw error;
    }
  }

  async getInProgressItems(limit = 25, signal?: AbortSignal): Promise<LibraryItem[]> {
    const res = await this.request<{ libraryItems: LibraryItem[] }>(
      `/api/me/items-in-progress?limit=${limit}`,
      { signal }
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
    await this.requestVoid(`/api/me/item/${libraryItemId}/bookmark/${time}`, {
      method: 'DELETE',
    });
  }

  async getSeries(libraryId: string, signal?: AbortSignal): Promise<Series[]> {
    const res = await this.request<{ results: Series[] }>(
      `/api/libraries/${libraryId}/series?limit=1000`,
      { signal }
    );
    return res.results;
  }

  async getCollections(libraryId?: string, signal?: AbortSignal): Promise<Collection[]> {
    const path = libraryId
      ? `/api/libraries/${libraryId}/collections?limit=1000`
      : '/api/collections?limit=1000';
    const res = await this.request<{ results: Collection[] }>(path, { signal });
    return res.results;
  }

  async getAuthors(libraryId: string, signal?: AbortSignal): Promise<Author[]> {
    const res = await this.request<{ authors: Author[] }>(
      `/api/libraries/${libraryId}/authors`,
      { signal }
    );
    return res.authors.map((author) => (
      author.libraryId ? author : { ...author, libraryId }
    ));
  }

  async getAuthor(authorId: string, include: string[] = []): Promise<AuthorDetails> {
    const params = new URLSearchParams();
    if (include.length) params.set('include', include.join(','));
    const query = params.toString();
    return this.request<AuthorDetails>(
      `/api/authors/${authorId}${query ? `?${query}` : ''}`
    );
  }

  async getNarrators(libraryId: string, signal?: AbortSignal): Promise<Narrator[]> {
    const res = await this.request<{ narrators: Narrator[] }>(
      `/api/libraries/${libraryId}/narrators`,
      { signal }
    );
    return res.narrators.map((narrator) => ({ ...narrator, libraryId }));
  }

  getAuthorImageUrl(authorId: string, ts?: number): string {
    const baseUrl = this.baseUrl.replace(/\/+$/, '');
    return `${baseUrl}/api/authors/${authorId}/image${ts ? `?ts=${ts}` : ''}`;
  }

  async getListeningStats(signal?: AbortSignal): Promise<ListeningStats> {
    return this.request<ListeningStats>('/api/me/listening-stats', { signal }, 30000);
  }

}
