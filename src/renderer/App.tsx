import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlayerProvider } from './context/PlayerContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { AuthScreen } from './components/Auth/AuthScreen';
import AppLayout from './components/Layout/AppLayout';
import HomePage from './components/Home/HomePage';
import BookList from './components/Book/BookList';
import BookDetail from './components/Book/BookDetail';
import './i18n';
import type { LibraryItem } from './types/abs';

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const { books } = useLibrary();
  const [activeView, setActiveView] = useState('home');
  const [selectedBook, setSelectedBook] = useState<LibraryItem | null>(null);

  if (isLoading) {
    return (
      <div style={{
        display: 'flex', justifyContent: 'center', alignItems: 'center',
        height: '100vh', background: '#121212', color: '#fff',
      }}>
        Loading...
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

  const renderContent = () => {
    if (activeView === 'book-detail' && selectedBook) {
      return <BookDetail book={selectedBook} onBack={() => setActiveView('home')} />;
    }

    switch (activeView) {
      case 'home':
        return <HomePage onBookClick={handleBookClick} />;
      case 'continue':
      case 'library':
        return (
          <div style={{ padding: '24px 32px' }}>
            <BookList books={books} title="Library" onBookClick={handleBookClick} />
          </div>
        );
      default:
        return (
          <div style={{ padding: 40, color: '#aaa', textAlign: 'center' }}>
            <p style={{ fontSize: 18 }}>🚧 Coming soon</p>
          </div>
        );
    }
  };

  return (
    <AppLayout activeView={activeView} onNavigate={setActiveView}>
      {renderContent()}
    </AppLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PlayerProvider>
        <LibraryProvider>
          <AppContent />
        </LibraryProvider>
      </PlayerProvider>
    </AuthProvider>
  );
}
