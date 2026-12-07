// @vitest-environment jsdom

import React from 'react';
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import App from './App';

describe('App', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: vi.fn(() => null),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      },
      configurable: true,
    });

    global.fetch = vi.fn((input) => {
      if (String(input) === '/api/collection') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            collections: [
              { id: 1, title: 'Family', owner: 'demo-user', photoCount: 3 },
              { id: 2, title: 'Trip', owner: 'other-user', shared: true, photoCount: 5 },
              { id: 3, title: 'People', owner: 'app', generated: true, photoCount: 2 },
            ],
          }),
        });
      }

      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
  });

  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');
  });

  test('redirects unauthenticated users away from protected pages', async () => {
    window.history.pushState({}, '', '/collections');
    render(React.createElement(App));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /login/i })).toBeTruthy();
    });
  });

  test('shows the login form directly even when a token is already present', async () => {
    sessionStorage.setItem('photo-app-token', 'demo-token');
    window.history.pushState({}, '', '/login');

    render(React.createElement(App));

    expect(await screen.findByRole('heading', { name: /login/i })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: /username/i })).toBeTruthy();
    expect(document.querySelector('input[name="password"]')).toBeTruthy();
    expect(screen.getByRole('button', { name: /log in/i })).toBeTruthy();
  });

  test.each(['/photos', '/map', '/people', '/collections', '/collections/42', '/account']) (
    'redirects unauthenticated users from %s to login',
    async (path) => {
      window.history.pushState({}, '', path);
      render(React.createElement(App));

      expect(await screen.findByRole('heading', { name: /login/i })).toBeTruthy();
      expect(window.location.pathname).toBe('/login');
    }
  );

  test('logs in and returns to the originally requested protected route', async () => {
    window.history.pushState({}, '', '/collections');
    global.fetch = vi.fn(async (input) => {
      if (String(input) === '/api/auth/login') {
        return {
          ok: true,
          text: async () => 'demo-token',
        };
      }

      if (String(input) === '/api/collection') {
        return {
          ok: true,
          json: async () => ({ collections: [] }),
        };
      }

      return { ok: true, json: async () => ({}) };
    });

    render(React.createElement(App));
    expect(await screen.findByRole('heading', { name: /login/i })).toBeTruthy();

    fireEvent.change(screen.getByRole('textbox', { name: /username/i }), {
      target: { value: 'demo-user' },
    });
    fireEvent.change(document.querySelector('input[name="password"]'), {
      target: { value: 'password' },
    });
    fireEvent.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
      expect(sessionStorage.getItem('photo-app-token')).toBe('demo-token');
      expect(window.location.pathname).toBe('/collections');
    });
  });

  test('shows the collections navigation and page sections for logged-in users', async () => {
    sessionStorage.setItem('photo-app-token', 'demo-token');
    window.history.pushState({}, '', '/collections');

    render(React.createElement(App));

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /collections/i })).toBeTruthy();
    });

    await waitFor(() => {
      expect(screen.getByText(/my collections/i)).toBeTruthy();
      expect(screen.getByText(/shared collections/i)).toBeTruthy();
      expect(screen.getByText(/generated collections/i)).toBeTruthy();
    });
  });

  test('renders real thumbnails in the collection picker', async () => {
    sessionStorage.setItem('photo-app-token', 'demo-token');
    global.fetch = vi.fn((input, init) => {
      if (String(input).startsWith('/api/collection')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ collections: [] }),
        });
      }

      if (String(input).startsWith('/api/photo/photos/file/')) {
        return Promise.resolve({
          ok: true,
          blob: async () => new Blob(['thumb'], { type: 'image/jpeg' }),
        });
      }

      if (String(input).startsWith('/api/photo/photos')) {
        return Promise.resolve({
          ok: true,
          json: async () => [
            { id: 42, filePath: 'folder/photo-42.jpg', thumbnailPath: 'thumbs/42.jpg' },
            { id: 43, filePath: 'folder/photo-43.jpg', thumbnailPath: 'thumbs/43.jpg' },
          ],
        });
      }

      return Promise.resolve({ ok: true, json: async () => ({}) });
    });

    window.history.pushState({}, '', '/collections');
    render(React.createElement(App));

    await waitFor(() => {
      expect(screen.getByText(/my collections/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /create collection/i }));

    await waitFor(() => {
      expect(screen.getByText(/choose photos to include/i)).toBeTruthy();
    });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        '/api/photo/photos/file/thumbs/42.jpg',
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer demo-token' }),
        })
      );
    }, { timeout: 2000 });
  });

  test('sends a real create collection request with JSON payload', async () => {
    sessionStorage.setItem('photo-app-token', 'demo-token');
    const fetchMock = vi.fn((input, init) => {
      if (String(input).startsWith('/api/collection')) {
        if (String(input) === '/api/collection') {
          return Promise.resolve({ ok: true, json: async () => ({ collections: [] }) });
        }

        if (String(input).startsWith('/api/collection/create')) {
          return Promise.resolve({ ok: true, json: async () => ({ id: 99, title: 'Holiday' }) });
        }
      }

      if (String(input).startsWith('/api/photo/photos')) {
        return Promise.resolve({ ok: true, json: async () => [] });
      }

      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    global.fetch = fetchMock;

    window.history.pushState({}, '', '/collections');
    render(React.createElement(App));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create collection/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /create collection/i }));

    fireEvent.change(screen.getByPlaceholderText(/e.g. summer trip/i), { target: { value: 'Holiday' } });
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/collection/create?'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer demo-token',
          }),
          body: JSON.stringify({ title: 'Holiday', photoIDs: [] }),
        })
      );
    });
  });
});
