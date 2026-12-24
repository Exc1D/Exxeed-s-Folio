import React, { createContext, useContext } from 'react';
import type { AppRoute } from '../types/blog';

function decodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function parseRouteFromPath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { view: 'journal' };
  if (clean === '/archive') return { view: 'archive' };
  if (clean === '/about') return { view: 'about' };
  if (clean === '/admin') return { view: 'admin' };
  if (clean === '/settings') return { view: 'settings' };
  if (clean === '/write') return { view: 'editor' };
  if (clean.startsWith('/edit/')) {
    return { view: 'editor', postId: decodeSegment(clean.slice('/edit/'.length)) };
  }
  if (clean.startsWith('/post/')) {
    return { view: 'post', slug: decodeSegment(clean.slice('/post/'.length)) };
  }
  return { view: 'missing' };
}

export function routeToPath(route: AppRoute): string {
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
    case 'missing':
      return window.location.pathname;
  }
}

export const NavigateContext = createContext<(route: AppRoute) => void>(() => {});

export function useNavigate() {
  return useContext(NavigateContext);
}

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: AppRoute;
};

/**
 * A real anchor (open in new tab, copy link, middle click all work) that
 * turns a plain left click into an in-app page turn.
 */
export function Link({ to, onClick, children, ...rest }: LinkProps) {
  const navigate = useNavigate();
  return (
    <a
      {...rest}
      href={routeToPath(to)}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
