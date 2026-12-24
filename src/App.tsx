import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { JournalView } from './components/JournalView';
import { ArchiveView } from './components/ArchiveView';
import { AboutView } from './components/AboutView';
import { NotFoundView } from './components/NotFoundView';
import { SunIntro } from './components/SunIntro';
import { setAmbientRain } from './lib/deskAudio';
import { NavigateContext, parseRouteFromPath, routeToPath } from './lib/router';
import { readStored, readStoredJson, writeStored } from './lib/storage';
import { uniqueSlug } from './lib/posts';
import { generateSlug } from './lib/sanitize';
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

// The writing desk is only for the keeper; readers never download it.
const AdminView = lazy(() =>
  import('./components/AdminView').then((m) => ({ default: m.AdminView })),
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView })),
);
const RichEditor = lazy(() =>
  import('./components/RichEditor').then((m) => ({ default: m.RichEditor })),
);

const LAMP_STORAGE_KEY = 'folio_lamp_mode_v1';
const SOUND_STORAGE_KEY = 'folio_desk_sound_v1';
const SETTINGS_CACHE_KEY = 'folio_site_settings_v1';
const INTRO_SEEN_KEY = 'folio_intro_seen_v1';
const LAMP_ORDER: LampMode[] = ['paper', 'golden', 'dusk'];

/** The last settings this browser saw, so the title never flickers on arrival. */
function loadCachedSettings(): SiteSettings {
  const cached = readStoredJson<Partial<SiteSettings>>(SETTINGS_CACHE_KEY);
  return { ...DEFAULT_SITE_SETTINGS, ...cached, updatedBy: '', updatedAt: null };
}

function cacheSettings({ updatedBy: _by, updatedAt: _at, ...rest }: SiteSettings): void {
  writeStored(SETTINGS_CACHE_KEY, JSON.stringify(rest));
}

/** The drawing greets a first arrival at the front page, not every reload. */
function shouldPlayIntro(): boolean {
  if (window.location.pathname !== '/') return false;
  if (loadCachedSettings().blogTitle !== DEFAULT_SITE_SETTINGS.blogTitle) return false;
  try {
    return sessionStorage.getItem(INTRO_SEEN_KEY) !== '1';
  } catch {
    return true;
  }
}

function Waiting() {
  return (
    <p role="status" className="py-28 text-center font-serif italic text-ink-3">
      Turning the page…
    </p>
  );
}

function FolioShell() {
  const { user, authReady, isAdmin, authError, signingIn, signIn, signOut } = useAuth();

  const [route, setRoute] = useState<AppRoute>(() =>
    parseRouteFromPath(window.location.pathname),
  );
  // Changes on every navigation, so "New Entry" from the editor gives a fresh sheet.
  const [visit, setVisit] = useState(0);
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(loadCachedSettings);
  const [previewSettings, setPreviewSettings] = useState<Omit<
    SiteSettings,
    'updatedBy' | 'updatedAt'
  > | null>(null);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [introDone, setIntroDone] = useState(() => !shouldPlayIntro());
  const [lampMode, setLampMode] = useState<LampMode>(() => {
    const lit = document.documentElement.getAttribute('data-lamp');
    return LAMP_ORDER.find((mode) => mode === lit) ?? 'paper';
  });
  const [soundEnabled, setSoundEnabled] = useState(
    () => readStored(SOUND_STORAGE_KEY) === 'on',
  );
  const [rainEnabled, setRainEnabled] = useState(false);
  const pendingScroll = useRef<number | null>(null);
  const loadSeq = useRef(0);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // the intro simply plays again next time
    }
  }, []);

  const cycleLampMode = () => {
    const next = LAMP_ORDER[(LAMP_ORDER.indexOf(lampMode) + 1) % LAMP_ORDER.length];
    setLampMode(next);
    writeStored(LAMP_STORAGE_KEY, next);
  };

  const toggleSound = () => {
    setSoundEnabled(!soundEnabled);
    writeStored(SOUND_STORAGE_KEY, soundEnabled ? 'off' : 'on');
  };

  const toggleRain = () => {
    setAmbientRain(!rainEnabled);
    setRainEnabled(!rainEnabled);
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

  // Apply active accent tone & mood lamp to root element
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', effectiveSettings.accentTone);
    root.setAttribute('data-lamp', lampMode);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg-paper').trim());
  }, [effectiveSettings.accentTone, lampMode]);

  // Each history entry remembers how far down the page you were.
  const rememberScroll = useCallback(() => {
    window.history.replaceState({ scrollY: window.scrollY }, '');
  }, []);

  const showRoute = useCallback((next: AppRoute) => {
    setPreviewSettings(null);
    setRoute(next);
    setVisit((n) => n + 1);
  }, []);

  // Listen to browser back/forward navigation
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const onPopState = (e: PopStateEvent) => {
      pendingScroll.current = (e.state as { scrollY?: number } | null)?.scrollY ?? 0;
      showRoute(parseRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pagehide', rememberScroll);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pagehide', rememberScroll);
    };
  }, [showRoute, rememberScroll]);

  const navigate = useCallback(
    (next: AppRoute) => {
      const path = routeToPath(next);
      if (window.location.pathname !== path) {
        rememberScroll();
        window.history.pushState({}, '', path);
      }
      showRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [rememberScroll, showRoute],
  );

  useEffect(() => {
    if (pendingScroll.current === null || loadingPosts) return;
    window.scrollTo({ top: pendingScroll.current, behavior: 'instant' });
    pendingScroll.current = null;
  }, [visit, loadingPosts]);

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

  /** Re-reads the shelves without blanking the page you are looking at. */
  const refresh = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoadError(null);
    try {
      const [loadedSettings, loadedPosts] = await Promise.all([
        fetchSiteSettings(),
        fetchPosts(isAdmin),
      ]);
      // A slower, older request must not overwrite a newer one.
      if (seq !== loadSeq.current) return;
      setSettings(loadedSettings);
      cacheSettings(loadedSettings);
      setPosts(loadedPosts);
    } catch {
      if (seq !== loadSeq.current) return;
      setLoadError('Could not load journal entries right now. Please try again.');
    }
    setLoadingPosts(false);
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    setLoadingPosts(true);
    void refresh();
  }, [authReady, refresh]);

  const activePost = useMemo(() => {
    if (route.view !== 'post') return null;
    return (
      posts.find((p) => p.slug === route.slug && (isAdmin || p.status === 'published')) ?? null
    );
  }, [route, posts, isAdmin]);

  const editingPost = useMemo(() => {
    if (route.view !== 'editor' || !route.postId) return null;
    return posts.find((p) => p.id === route.postId) ?? null;
  }, [route, posts]);

  const busy = !authReady || loadingPosts;
  const missing =
    route.view === 'missing' ||
    (!busy && !loadError && route.view === 'post' && !activePost) ||
    (!busy && !loadError && isAdmin && route.view === 'editor' && !!route.postId && !editingPost);

  const pageName = missing
    ? 'Page not found'
    : route.view === 'post'
      ? activePost?.title
      : route.view === 'editor'
        ? (editingPost?.title ?? 'New entry')
        : { archive: 'Archive', about: 'About', admin: 'Admin', settings: 'Settings', journal: null }[
            route.view as 'journal'
          ];

  useEffect(() => {
    const { blogTitle, tagline } = effectiveSettings;
    document.title = pageName ? `${pageName} · ${blogTitle}` : `${blogTitle} — Personal Journal`;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', activePost?.excerpt || tagline);
  }, [pageName, activePost?.excerpt, effectiveSettings]);

  const handleSavePost = async (raw: PostInput) => {
    if (!user || !isAdmin) throw new Error('Admin access required');
    const input = {
      ...raw,
      slug: uniqueSlug(generateSlug(raw.slug || raw.title), posts, editingPost?.id),
    };
    let savedId = editingPost?.id;
    if (editingPost) await updatePost(editingPost, input);
    else savedId = await createPost(user.uid, input);
    await refresh();

    if (input.status === 'published') {
      navigate({ view: 'post', slug: input.slug });
    } else if (!editingPost && savedId) {
      // Stay at the desk: a saved draft just gains its own address.
      const next: AppRoute = { view: 'editor', postId: savedId };
      window.history.replaceState(window.history.state, '', routeToPath(next));
      setRoute(next);
    }
  };

  const handleToggleStatus = async (post: PostRecord, next: PostStatus) => {
    await togglePostStatus(post, next);
    await refresh();
  };

  const handleTogglePin = async (post: PostRecord) => {
    await togglePostPinned(post);
    await refresh();
  };

  const handleDelete = async (postId: string) => {
    await deletePost(postId);
    await refresh();
  };

  const handleSeedStarters = async () => {
    if (!user || !isAdmin) return;
    const startNum = getNextEntryNumber(posts);
    await seedStarterPostsExplicit(user.uid, settings.authorDisplayName, startNum);
    await refresh();
  };

  const handleSaveSettings = async (
    next: Omit<SiteSettings, 'updatedBy' | 'updatedAt'>,
  ) => {
    if (!user || !isAdmin) throw new Error('Admin access required');
    await saveSiteSettings(user.uid, next);
    await refresh();
    setPreviewSettings(null);
  };

  const journal = (
    <JournalView
      posts={posts}
      activePost={activePost}
      settings={effectiveSettings}
      isAdmin={isAdmin}
      loading={busy}
      soundEnabled={soundEnabled}
    />
  );

  const adminDesk = (
    <AdminView
      authReady={authReady}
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
  );

  const renderView = () => {
    if (missing) return <NotFoundView />;
    switch (route.view) {
      case 'journal':
      case 'post':
        return journal;
      case 'archive':
        return (
          <ArchiveView
            key={visit}
            posts={posts}
            isAdmin={isAdmin}
            loading={busy}
            soundEnabled={soundEnabled}
          />
        );
      case 'about':
        return (
          <AboutView
            settings={effectiveSettings}
            posts={posts}
            isAdmin={isAdmin}
            onNavigate={navigate}
          />
        );
      case 'admin':
        return adminDesk;
      case 'settings':
        if (busy) return <Waiting />;
        return isAdmin ? (
          <SettingsView
            settings={settings}
            isAdmin={isAdmin}
            onSave={handleSaveSettings}
            onSignIn={signIn}
            onPreviewChange={setPreviewSettings}
          />
        ) : (
          adminDesk
        );
      case 'editor':
        // Wait for the entry to arrive before laying it on the desk.
        if (!authReady || (route.postId ? !editingPost : loadingPosts && !posts.length)) {
          return <Waiting />;
        }
        return isAdmin ? (
          <RichEditor
            key={visit}
            existingPost={editingPost}
            defaultEntryNumber={getNextEntryNumber(posts)}
            settings={effectiveSettings}
            soundEnabled={soundEnabled}
            onSave={handleSavePost}
            onCancel={() => navigate({ view: 'admin' })}
          />
        ) : (
          adminDesk
        );
      default:
        return <NotFoundView />;
    }
  };

  return (
    <NavigateContext.Provider value={navigate}>
      <div className="min-h-screen flex flex-col bg-paper text-ink relative">
        <a href="#folio-main" className="folio-skip accent-btn px-3 py-2 text-xs rounded-sm">
          Skip to the page
        </a>

        {effectiveSettings.showGridLines && (
          <div className="folio-desk-grid" aria-hidden="true" />
        )}

        {/* Tactile archival paper grain overlay */}
        <div className="folio-grain" aria-hidden="true" />

        {/* Orange-sun calligraphic drawing intro that lands in the header */}
        {!introDone && (
          <SunIntro
            blogTitle={effectiveSettings.blogTitle}
            tagline={effectiveSettings.tagline}
            dataReady={!busy}
            onComplete={handleIntroComplete}
          />
        )}

        <Header
          blogTitle={effectiveSettings.blogTitle}
          route={route}
          isAdmin={isAdmin}
          headerSunReady={introDone}
          lampMode={lampMode}
          onCycleLamp={cycleLampMode}
        />

        {loadError && (
          <div role="alert" className="relative max-w-[1200px] w-full mx-auto px-6 sm:px-8 pt-6">
            <div className="px-4 py-3 text-sm text-[var(--folio-accent)] accent-bg-soft border accent-border rounded-sm flex items-center justify-between gap-4">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => {
                  setLoadingPosts(true);
                  void refresh();
                }}
                className="text-xs font-medium underline underline-offset-4 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        <main id="folio-main" tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={<Waiting />}>{renderView()}</Suspense>
        </main>

        <Footer
          blogTitle={effectiveSettings.blogTitle}
          authorName={effectiveSettings.authorDisplayName}
          isAdmin={isAdmin}
          lampMode={lampMode}
          soundEnabled={soundEnabled}
          rainEnabled={rainEnabled}
          onCycleLamp={cycleLampMode}
          onToggleSound={toggleSound}
          onToggleRain={toggleRain}
        />
      </div>
    </NavigateContext.Provider>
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
