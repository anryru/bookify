import { useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useSettings } from '../context/SettingsContext';
import { buildMiniPlayerState } from '../utils/miniPlayerState';

export function MiniPlayerBridge() {
  const { client } = useAuth();
  const { settings } = useSettings();
  const {
    currentBook,
    currentChapter,
    currentTime,
    duration,
    isPlaying,
    playbackRate,
    volume,
    lyrics,
    seek,
    setPlaybackRate,
    setVolume,
  } = usePlayer();

  const state = useMemo(
    () => buildMiniPlayerState({
      book: currentBook,
      chapter: currentChapter,
      currentTime,
      duration,
      isPlaying,
      playbackRate,
      volume,
      lyrics,
      coverUrl: currentBook && client ? client.getItemCoverUrl(currentBook.id, 160) : '',
      settings,
    }),
    [currentBook, currentChapter, currentTime, duration, isPlaying, playbackRate, volume, lyrics, client, settings]
  );

  useEffect(() => {
    window.api?.miniPlayer?.updateState?.(state);
  }, [state]);

  useEffect(() => {
    const unsubscribe = window.api?.miniPlayer?.onSeek?.((time) => {
      seek(time);
    });
    return unsubscribe;
  }, [seek]);

  useEffect(() => {
    const unsubscribe = window.api?.miniPlayer?.onSetPlaybackRate?.((rate) => {
      setPlaybackRate(rate);
    });
    return unsubscribe;
  }, [setPlaybackRate]);

  useEffect(() => {
    const unsubscribe = window.api?.miniPlayer?.onSetVolume?.((nextVolume) => {
      setVolume(nextVolume);
    });
    return unsubscribe;
  }, [setVolume]);

  return null;
}
