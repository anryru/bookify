import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../theme/ThemeContext';
import readerHtmlUrl from './epub-reader.html?url';

interface EpubReaderProps {
  itemId: string;
  onClose?: () => void;
}

export function EpubReader({ itemId, onClose }: EpubReaderProps) {
  const { client } = useAuth();
  const theme = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client) {
      setError('Not authenticated');
      setLoading(false);
      return;
    }

    const c = client;
    let cancelled = false;

    async function loadBook() {
      try {
        // Get the ebook file URL from ABS
        const item = await c.getItem(itemId);
        const ebookFile = item.media?.ebookFile;
        if (!ebookFile) {
          if (!cancelled) setError('No ebook file found');
          return;
        }

        // Download the ebook as ArrayBuffer
        const serverUrl = c.serverUrl;
        const token = c.authToken;
        const fileUrl = `${serverUrl}/api/items/${itemId}/ebook`;

        const response = await fetch(fileUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          // Fallback: try the file path directly
          const fallbackUrl = `${serverUrl}${ebookFile.path}`;
          const fallbackResp = await fetch(fallbackUrl, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!fallbackResp.ok) {
            if (!cancelled) setError(`Failed to download: ${response.status}`);
            return;
          }
          const buffer = await fallbackResp.arrayBuffer();
          if (!cancelled) sendToIframe(buffer);
          return;
        }

        const buffer = await response.arrayBuffer();
        if (!cancelled) sendToIframe(buffer);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load book');
      }
    }

    function sendToIframe(buffer: ArrayBuffer) {
      const iframe = iframeRef.current;
      if (!iframe?.contentWindow) return;

      const handler = (e: MessageEvent) => {
        if (e.data?.type === 'ready') {
          iframe.contentWindow?.postMessage({ type: 'open', buffer }, '*');
          setLoading(false);
          window.removeEventListener('message', handler);
        }
      };
      window.addEventListener('message', handler);
    }

    loadBook();
    return () => { cancelled = true; };
  }, [client, itemId]);

  if (error) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 16, color: theme.colors.textMuted,
      }}>
        <p>{error}</p>
        {onClose && (
          <button onClick={onClose} style={{
            background: 'none', border: `1px solid ${theme.colors.border}`,
            color: theme.colors.textSecondary, padding: '8px 16px', borderRadius: theme.radius.md,
            cursor: 'pointer',
          }}>Close</button>
        )}
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {loading && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
          justifyContent: 'center', background: theme.colors.bg, zIndex: 5,
          color: theme.colors.textMuted,
        }}>
          Loading book...
        </div>
      )}
      <iframe
        ref={iframeRef}
        src={readerHtmlUrl}
        style={{
          width: '100%', height: '100%', border: 'none',
          background: theme.colors.bg,
        }}
        sandbox="allow-scripts allow-same-origin"
        title="E-book Reader"
      />
    </div>
  );
}
