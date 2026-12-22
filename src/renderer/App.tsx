import { useState, useEffect, lazy, Suspense, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlayerProvider } from './context/PlayerContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { AuthScreen } from './components/Auth/AuthScreen';
import { MediaSessionBridge } from './components/MediaSessionBridge';
import { MiniPlayerBridge } from './components/MiniPlayerBridge';
import { MiniPlayerNavigation } from './components/MiniPlayerNavigation';
import { BookLoader } from './components/BookLoader';
import AppLayout from './components/Layout/AppLayout';
import { BookFooter } from './theme/book/BookFooter';
import { PlayerBar } from './components/Player/PlayerBar';
import { HomePage } from './components/Home/HomePage';
import { BookList } from './components/Book/BookList';
import { LibraryPage } from './components/Library/LibraryPage';
import { BookDetail } from './components/Book/BookDetail';
import { SeriesPage } from './components/Series/SeriesPage';
import { SeriesDetail } from './components/Series/SeriesDetail';
import { CollectionPage } from './components/Collection/CollectionPage';
import { CollectionDetail } from './components/Collection/CollectionDetail';
import { AuthorsPage } from './components/Author/AuthorsPage';
import { AuthorDetail } from './components/Author/AuthorDetail';
import { NarratorsPage } from './components/Narrator/NarratorsPage';
import { NarratorDetail } from './components/Narrator/NarratorDetail';
import { StatsProvider } from './context/StatsContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { LoadingAnimationProvider } from './context/LoadingAnimationContext';
import { ThemeProvider, type ThemeMode } from './theme/ThemeContext';
import './i18n';
import type { LibraryItem, Series, Collection, Author, Narrator } from './types/abs';

const GrimoireLayout = lazy(() => import('./theme/book/GrimoireLayout').then((module) => ({
  default: module.GrimoireLayout,
})));
const SearchPage = lazy(() => import('./components/Search/SearchPage').then((module) => ({
  default: module.SearchPage,
})));
const StatsPage = lazy(() => import('./components/Stats/StatsPage').then((module) => ({
  default: module.StatsPage,
})));
const SettingsPage = lazy(() => import('./components/Settings/SettingsPage').then((module) => ({
  default: module.SettingsPage,
})));

function LoadingAnimationRoot({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  return (
    <LoadingAnimationProvider value={settings.loadingAnimation ?? 'shuffle'}>
      {children}
    </LoadingAnimationProvider>
  );
}

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const {
    inProgress,
    series: librarySeries,
    error: libraryError,
    refresh: refreshLibrary,
  } = useLibrary();
  const { settings } = useSettings();
  const { t } = useTranslation();
  const [activeView, setActiveView] = useState('home');
  const [selectedBook, setSelectedBook] = useState<LibraryItem | null>(null);
  const [selectedSeries, setSelectedSeries] = useState<Series | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(null);
  const [selectedAuthor, setSelectedAuthor] = useState<Author | null>(null);
  const [selectedNarrator, setSelectedNarrator] = useState<Narrator | null>(null);

  const isGrimoire = settings.design === 'grimoire';

  if (isLoading) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        height: '100vh', background: 'var(--theme-bg, #121212)', color: 'var(--theme-text, #fff)',
      }}>
        <BookLoader size="lg" centered />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const handleBookClick = (book: LibraryItem) => {
    setSelectedBook(book);
    setActiveView('book-detail');
  };

  const handleNavigate = (view: string) => {
    setActiveView(view);
    setSelectedBook(null);
    setSelectedSeries(null);
    setSelectedCollection(null);
    setSelectedAuthor(null);
    setSelectedNarrator(null);
  };

  const handleNarratorClick = (narrator: Narrator) => {
    setSelectedNarrator(narrator);
    setActiveView('narrator-detail');
  };

  const handleSeriesClick = (series: Series) => {
    setSelectedSeries(series);
    setActiveView('series-detail');
  };

  const handleCollectionClick = (collection: Collection) => {
    setSelectedCollection(collection);
    setActiveView('collection-detail');
  };

  const handleAuthorClick = (author: Author) => {
    setSelectedAuthor(author);
    setActiveView('author-detail');
  };

  const renderContent = () => {
    if (activeView === 'book-detail' && selectedBook) {
      return (
        <BookDetail
          book={selectedBook}
          onBack={() => setActiveView('home')}
          onAuthorClick={(author) => handleAuthorClick(author)}
          onNarratorClick={(narrator) => handleNarratorClick(narrator)}
          onSeriesClick={(seriesPartial) => {
            const full = librarySeries.find((s) => s.id === seriesPartial.id);
            if (full) handleSeriesClick(full);
          }}
        />
      );
    }

    switch (activeView) {
      case 'search':
        return (
          <SearchPage
            onBookClick={handleBookClick}
            onSeriesClick={handleSeriesClick}
            onAuthorClick={handleAuthorClick}
            onNarratorClick={handleNarratorClick}
          />
        );
      case 'home':
        return <HomePage onBookClick={handleBookClick} />;
      case 'continue':
        return (
          <div style={{ padding: '24px 32px' }}>
            <h2 style={{ color: 'var(--theme-text-secondary, #e0e0e0)', fontSize: 20, fontWeight: 600, margin: '0 0 16px 0' }}>
              Continue Listening
            </h2>
            <BookList books={inProgress} onBookClick={handleBookClick} />
            {inProgress.length === 0 && (
              <p style={{ color: 'var(--theme-text-muted, #666)', fontSize: 14 }}>No books in progress</p>
            )}
          </div>
        );
      case 'library':
        return <LibraryPage onBookClick={handleBookClick} />;
      case 'series':
        return <SeriesPage onSeriesClick={handleSeriesClick} />;
      case 'series-detail':
        if (selectedSeries) {
          return (
            <SeriesDetail
              series={selectedSeries}
              onBack={() => setActiveView('series')}
              onBookClick={handleBookClick}
            />
          );
        }
        return <SeriesPage onSeriesClick={handleSeriesClick} />;
      case 'collections':
        return <CollectionPage onCollectionClick={handleCollectionClick} />;
      case 'collection-detail':
        if (selectedCollection) {
          return (
            <CollectionDetail
              collection={selectedCollection}
              onBack={() => setActiveView('collections')}
              onBookClick={handleBookClick}
            />
          );
        }
        return <CollectionPage onCollectionClick={handleCollectionClick} />;
      case 'authors':
        return <AuthorsPage onAuthorClick={handleAuthorClick} />;
      case 'author-detail':
        if (selectedAuthor) {
          return (
            <AuthorDetail
              author={selectedAuthor}
              onBack={() => setActiveView('authors')}
              onBookClick={handleBookClick}
            />
          );
        }
        return <AuthorsPage onAuthorClick={handleAuthorClick} />;
      case 'narrators':
        return <NarratorsPage onNarratorClick={handleNarratorClick} />;
      case 'stats':
        return <StatsPage onBookClick={handleBookClick} />;
      case 'settings':
        return <SettingsPage />;
      case 'narrator-detail':
        if (selectedNarrator) {
          return (
            <NarratorDetail
              narrator={selectedNarrator}
              onBack={() => setActiveView('narrators')}
              onBookClick={handleBookClick}
            />
          );
        }
        return <NarratorsPage onNarratorClick={handleNarratorClick} />;
      default:
        return (
          <div style={{ padding: 40, color: 'var(--theme-text-muted, #aaa)', textAlign: 'center' }}>
            <p style={{ fontSize: 18 }}>🚧 Coming soon</p>
          </div>
        );
    }
  };

  const playerBar = isGrimoire
    ? <BookFooter onOpenBook={handleBookClick} onOpenAuthor={handleAuthorClick} />
    : <PlayerBar onOpenBook={handleBookClick} onOpenAuthor={handleAuthorClick} />;

  const themeMode: ThemeMode = settings.theme ?? 'dark';

  const content = (
    <Suspense fallback={<BookLoader size="lg" centered />}>
      {libraryError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            padding: '10px 32px',
            backgroundColor: 'rgba(231, 76, 60, 0.12)',
            borderBottom: '1px solid var(--theme-border, #333)',
            color: '#e74c3c',
            fontSize: 14,
          }}
        >
          <span>{t('common.error')}: {libraryError}</span>
          <button
            type="button"
            onClick={() => { void refreshLibrary(); }}
            style={{
              backgroundColor: 'var(--theme-bg-input, #2a2a2a)',
              color: 'var(--theme-text, #fff)',
              border: 'none',
              borderRadius: 6,
              padding: '6px 14px',
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            {t('common.retry')}
          </button>
        </div>
      )}
      {renderContent()}
    </Suspense>
  );

  return (
    <ThemeProvider design={settings.design} themeMode={themeMode}>
      <MiniPlayerNavigation onOpenBook={handleBookClick} onOpenAuthor={handleAuthorClick} />
      {isGrimoire ? (
        <Suspense fallback={null}>
          <GrimoireLayout activeView={activeView} onNavigate={handleNavigate} playerBar={playerBar} hasPlayer={playerBar != null}>
            {content}
          </GrimoireLayout>
        </Suspense>
      ) : (
        <AppLayout activeView={activeView} onNavigate={handleNavigate} playerBar={playerBar} hasPlayer={playerBar != null}>
          {content}
        </AppLayout>
      )}
    </ThemeProvider>
  );
}

function GlobalDragDropGuard() {
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const onDrop = (e: DragEvent) => {
      // Only prevent default if files are present — lets the event reach inner elements
      if (e.dataTransfer && e.dataTransfer.types.includes('Files')) {
        e.preventDefault();
        // Dispatch a custom event so LyricsPanel can pick it up
        const customEvent = new CustomEvent('file-drop', {
          detail: { dataTransfer: e.dataTransfer },
          bubbles: true,
        });
        e.target?.dispatchEvent(customEvent);
      }
    };
    document.body.addEventListener('dragover', onDragOver);
    document.body.addEventListener('drop', onDrop, true); // capture phase
    return () => {
      document.body.removeEventListener('dragover', onDragOver);
      document.body.removeEventListener('drop', onDrop, true);
    };
  }, []);
  return null;
}

export default function App() {
  return (
    <>
    <GlobalDragDropGuard />
    <AuthProvider>
      <SettingsProvider>
        <LoadingAnimationRoot>
        <PlayerProvider>
          <MediaSessionBridge />
          <MiniPlayerBridge />
          <LibraryProvider>
            <StatsProvider>
              <AppContent />
            </StatsProvider>
          </LibraryProvider>
        </PlayerProvider>
        </LoadingAnimationRoot>
      </SettingsProvider>
    </AuthProvider>
    </>
  );
}
