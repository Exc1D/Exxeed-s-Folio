import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { JournalView } from './components/JournalView';
import { ArchiveView } from './components/ArchiveView';
import { AboutView } from './components/AboutView';
import { AdminView } from './components/AdminView';
import { SettingsView } from './components/SettingsView';
import { RichEditor } from './components/RichEditor';
import { SunIntro } from './components/SunIntro';
import { testConnection } from './lib/firebase';
import { setAmbientRain } from './lib/deskAudio';
import { CloudRain, Moon, Sun, Sunset, Volume2, VolumeX } from 'lucide-react';
import {
  createPost,
  deletePost,
  fetchPosts,
  fetchSiteSettings,
  getNextEntryNumber,
  saveSiteSettings,
  seedStarterPostsExplicit,
  togglePostPinned,
  togglePostStatus,
  updatePost,
} from './lib/blogService';
import {
  DEFAULT_SITE_SETTINGS,
  type AppRoute,
  type LampMode,
  type PostInput,
  type PostRecord,
  type PostStatus,
  type SiteSettings,
} from './types/blog';

const LAMP_STORAGE_KEY = 'folio_lamp_mode_v1';
const SOUND_STORAGE_KEY = 'folio_desk_sound_v1';
const LAMP_ORDER: LampMode[] = ['paper', 'golden', 'dusk'];
const LAMP_LABELS: Record<LampMode, string> = {
  paper: 'Paper',
  golden: 'Golden',
  dusk: 'Dusk',
};

function parseRouteFromPath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { view: 'journal' };
  if (clean === '/archive') return { view: 'archive' };
  if (clean === '/about') return { view: 'about' };
  if (clean === '/admin') return { view: 'admin' };
  if (clean === '/settings') return { view: 'settings' };
  if (clean === '/write') return { view: 'editor' };
  if (clean.startsWith('/edit/')) {
    const postId = decodeURIComponent(clean.slice('/edit/'.length));
    return postId ? { view: 'editor', postId } : { view: 'admin' };
  }
  if (clean.startsWith('/post/')) {
    const slug = decodeURIComponent(clean.slice('/post/'.length));
    return slug ? { view: 'post', slug } : { view: 'journal' };
  }
  return { view: 'journal' };
}

function routeToPath(route: AppRoute): string {
  switch (route.view) {
    case 'journal':
      return '/';
    case 'archive':
      return '/archive';
    case 'about':
      return '/about';
    case 'admin':
      return '/admin';
    case 'settings':
      return '/settings';
    case 'editor':
      return route.postId ? `/edit/${encodeURIComponent(route.postId)}` : '/write';
    case 'post':
      return `/post/${encodeURIComponent(route.slug)}`;
  }
}

function FolioShell() {
  const { user, authReady, isAdmin, authError, signingIn, signIn, signOut } = useAuth();

  const [route, setRoute] = useState<AppRoute>(() =>
    parseRouteFromPath(window.location.pathname),
  );
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [settings, setSettings] = useState<SiteSettings>({
    ...DEFAULT_SITE_SETTINGS,
    updatedBy: '',
    updatedAt: null,
  });
  const [previewSettings, setPreviewSettings] = useState<Omit<
    SiteSettings,
    'updatedBy' | 'updatedAt'
  > | null>(null);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [introDone, setIntroDone] = useState(false);
  const [lampMode, setLampMode] = useState<LampMode>(() => {
    try {
      const saved = localStorage.getItem(LAMP_STORAGE_KEY);
      if (saved === 'paper' || saved === 'golden' || saved === 'dusk') return saved;
    } catch {
      // ignore storage errors
    }
    return 'paper';
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
    } catch {
      return false;
    }
  });
  const [rainEnabled, setRainEnabled] = useState(false);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  const cycleLampMode = () => {
    const idx = LAMP_ORDER.indexOf(lampMode);
    const next = LAMP_ORDER[(idx + 1) % LAMP_ORDER.length];
    setLampMode(next);
    try {
      localStorage.setItem(LAMP_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_STORAGE_KEY, next ? 'on' : 'off');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleRain = () => {
    setRainEnabled((prev) => {
      const next = !prev;
      setAmbientRain(next);
      return next;
    });
  };

  useEffect(() => {
    return () => {
      setAmbientRain(false);
    };
  }, []);

  const effectiveSettings: SiteSettings = useMemo(() => {
    if (!previewSettings) return settings;
    return {
      ...previewSettings,
      updatedBy: settings.updatedBy,
      updatedAt: settings.updatedAt,
    };
  }, [previewSettings, settings]);

  // Apply active accent tone & mood lamp to root element and sync document title
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', effectiveSettings.accentTone);
    document.documentElement.setAttribute('data-lamp', lampMode);
    document.title = `${effectiveSettings.blogTitle} — Personal Journal`;
  }, [effectiveSettings.accentTone, effectiveSettings.blogTitle, lampMode]);

  // Startup Firestore connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromPath(window.location.pathname));
      setPreviewSettings(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const path = routeToPath(next);
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setPreviewSettings(null);
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Discreet owner shortcut: Ctrl+Shift+A / Cmd+Shift+A opens the Admin desk
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        navigate({ view: 'admin' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  // Discreet mobile/mouse trigger: triple-click the footer colophon text within 1.2s
  const colophonTapRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const handleColophonTap = () => {
    const now = Date.now();
    if (now - colophonTapRef.current.last > 1200) {
      colophonTapRef.current = { count: 1, last: now };
      return;
    }
    const nextCount = colophonTapRef.current.count + 1;
    if (nextCount >= 3) {
      colophonTapRef.current = { count: 0, last: 0 };
      navigate({ view: 'admin' });
    } else {
      colophonTapRef.current = { count: nextCount, last: now };
    }
  };

  const reloadAll = useCallback(async () => {
    setLoadingPosts(true);
    setLoadError(null);
    try {
      const [loadedSettings, loadedPosts] = await Promise.all([
        fetchSiteSettings(),
        fetchPosts(isAdmin),
      ]);
      setSettings(loadedSettings);
      setPosts(loadedPosts);
    } catch {
      setLoadError('Could not load journal entries right now. Please refresh to try again.');
    } finally {
      setLoadingPosts(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    void reloadAll();
  }, [authReady, isAdmin, reloadAll]);

  const activePost = useMemo(() => {
    if (route.view !== 'post') return null;
    return posts.find((p) => p.slug === route.slug) ?? null;
  }, [route, posts]);

  const editingPost = useMemo(() => {
    if (route.view !== 'editor' || !route.postId) return null;
    return posts.find((p) => p.id === route.postId) ?? null;
  }, [route, posts]);

  const handleSavePost = async (input: PostInput) => {
    if (!user || !isAdmin) throw new Error('Admin access required');
    if (editingPost) {
      await updatePost(editingPost, input);
      await reloadAll();
      navigate({ view: 'post', slug: input.slug });
    } else {
      await createPost(user.uid, input);
      await reloadAll();
      if (input.status === 'published') {
        navigate({ view: 'post', slug: input.slug });
      } else {
        navigate({ view: 'admin' });
      }
    }
  };

  const handleToggleStatus = async (post: PostRecord, next: PostStatus) => {
    await togglePostStatus(post, next);
    await reloadAll();
  };

  const handleTogglePin = async (post: PostRecord) => {
    await togglePostPinned(post);
    await reloadAll();
  };

  const handleDelete = async (postId: string) => {
    await deletePost(postId);
    await reloadAll();
  };

  const handleSeedStarters = async () => {
    if (!user || !isAdmin) return;
    const startNum = getNextEntryNumber(posts);
    await seedStarterPostsExplicit(user.uid, settings.authorDisplayName, startNum);
    await reloadAll();
  };

  const handleSaveSettings = async (
    next: Omit<SiteSettings, 'updatedBy' | 'updatedAt'>,
  ) => {
    if (!user || !isAdmin) throw new Error('Admin access required');
    await saveSiteSettings(user.uid, next);
    setPreviewSettings(null);
    const refreshed = await fetchSiteSettings();
    setSettings(refreshed);
  };

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink relative">
      {/* Tactile archival paper grain overlay */}
      <div className="folio-grain" aria-hidden="true" />

      {/* Orange-sun calligraphic drawing intro that lands in the header */}
      {!introDone && (
        <SunIntro
          blogTitle={effectiveSettings.blogTitle}
          tagline={effectiveSettings.tagline}
          dataReady={authReady && !loadingPosts}
          onComplete={handleIntroComplete}
        />
      )}

      <Header
        blogTitle={effectiveSettings.blogTitle}
        route={route}
        isAdmin={isAdmin}
        signingIn={signingIn}
        headerSunReady={introDone}
        onNavigate={navigate}
        onSignIn={signIn}
      />

      {loadError && (
        <div
          role="alert"
          className="max-w-[1200px] w-full mx-auto px-6 sm:px-8 pt-6"
        >
          <div className="px-4 py-3 text-sm text-[#8f1811] bg-[rgba(158,27,20,0.08)] border border-[rgba(143,24,17,0.28)] rounded-sm flex items-center justify-between gap-4">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void reloadAll()}
              className="text-xs font-medium underline underline-offset-4 cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {(route.view === 'journal' || route.view === 'post') && (
          <JournalView
            posts={posts}
            activePost={route.view === 'post' ? activePost : null}
            settings={effectiveSettings}
            isAdmin={isAdmin}
            loading={loadingPosts}
            lampMode={lampMode}
            soundEnabled={soundEnabled}
            onNavigate={navigate}
            onSignIn={signIn}
          />
        )}

        {route.view === 'archive' && (
          <ArchiveView
            posts={posts}
            isAdmin={isAdmin}
            soundEnabled={soundEnabled}
            onNavigate={navigate}
          />
        )}

        {route.view === 'about' && (
          <AboutView
            settings={effectiveSettings}
            posts={posts}
            isAdmin={isAdmin}
            onNavigate={navigate}
          />
        )}

        {route.view === 'admin' && (
          <AdminView
            posts={posts}
            isSignedIn={Boolean(user)}
            isAdmin={isAdmin}
            userEmail={user?.email ?? null}
            authError={authError}
            signingIn={signingIn}
            onSignIn={signIn}
            onSignOut={signOut}
            onNavigate={navigate}
            onToggleStatus={handleToggleStatus}
            onTogglePin={handleTogglePin}
            onDelete={handleDelete}
            onSeedStarters={handleSeedStarters}
          />
        )}

        {route.view === 'settings' && (
          isAdmin ? (
            <SettingsView
              settings={settings}
              isAdmin={isAdmin}
              onSave={handleSaveSettings}
              onSignIn={signIn}
              onPreviewChange={setPreviewSettings}
            />
          ) : (
            <JournalView
              posts={posts}
              activePost={null}
              settings={effectiveSettings}
              isAdmin={false}
              loading={loadingPosts}
              lampMode={lampMode}
              soundEnabled={soundEnabled}
              onNavigate={navigate}
              onSignIn={signIn}
            />
          )
        )}

        {route.view === 'editor' && (
          isAdmin ? (
            <RichEditor
              key={editingPost?.id ?? 'new'}
              existingPost={editingPost}
              defaultEntryNumber={getNextEntryNumber(posts)}
              settings={effectiveSettings}
              soundEnabled={soundEnabled}
              onSave={handleSavePost}
              onCancel={() => navigate({ view: 'admin' })}
            />
          ) : (
            <AdminView
              posts={posts}
              isSignedIn={Boolean(user)}
              isAdmin={isAdmin}
              userEmail={user?.email ?? null}
              authError={authError}
              signingIn={signingIn}
              onSignIn={signIn}
              onSignOut={signOut}
              onNavigate={navigate}
              onToggleStatus={handleToggleStatus}
              onTogglePin={handleTogglePin}
              onDelete={handleDelete}
              onSeedStarters={handleSeedStarters}
            />
          )
        )}
      </main>

      <footer className="mt-16 border-t border-rule">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-3">
          <span
            onClick={handleColophonTap}
            className="select-none"
          >
            {effectiveSettings.blogTitle} · Kept by {effectiveSettings.authorDisplayName}
          </span>
          <div className="flex flex-wrap items-center gap-4 sm:gap-5">
            {/* Quiet Mood Lamp + Ambient Desk controls */}
            <div className="flex items-center gap-3 pr-3 sm:pr-4 border-r border-rule">
              <button
                type="button"
                onClick={cycleLampMode}
                title={`Switch reading lamp (currently ${LAMP_LABELS[lampMode]})`}
                className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer focus-ring rounded-sm whitespace-nowrap shrink-0"
              >
                {lampMode === 'paper' && <Sun size={13} />}
                {lampMode === 'golden' && <Sunset size={13} />}
                {lampMode === 'dusk' && <Moon size={13} />}
                <span>{LAMP_LABELS[lampMode]}</span>
              </button>

              <button
                type="button"
                onClick={toggleRain}
                aria-pressed={rainEnabled}
                title={rainEnabled ? 'Turn off rain ambience' : 'Play gentle rain ambience'}
                className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-ring rounded-sm whitespace-nowrap shrink-0 ${
                  rainEnabled ? 'accent-text font-medium' : 'hover:text-ink'
                }`}
              >
                <CloudRain size={13} />
                <span>Rain</span>
              </button>

              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={soundEnabled}
                title={soundEnabled ? 'Mute page & key sounds' : 'Enable subtle page & key sounds'}
                className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-ring rounded-sm whitespace-nowrap shrink-0 ${
                  soundEnabled ? 'accent-text font-medium' : 'hover:text-ink'
                }`}
              >
                {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                <span>Sound</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate({ view: 'journal' })}
              className="hover:text-ink cursor-pointer focus-ring rounded-sm"
            >
              Journal
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'archive' })}
              className="hover:text-ink cursor-pointer focus-ring rounded-sm"
            >
              Archive
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'about' })}
              className="hover:text-ink cursor-pointer focus-ring rounded-sm"
            >
              About
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate({ view: 'settings' })}
                className="hover:text-ink cursor-pointer focus-ring rounded-sm"
              >
                Settings
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <FolioShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
