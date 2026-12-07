import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PhotoSharePanel } from './PhotoSharePanel';

describe('PhotoSharePanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows shared users, adds a friend, and submits the share list', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (url, options = {}) => {
      if (url.includes('/api/auth/users/search')) {
        return {
          ok: true,
          status: 200,
          json: async () => ['John', 'Joan'],
        };
      }

      if (url.includes('/api/photo/share') && options.method === 'PUT') {
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }

      if (url.includes('/api/photo/share') && options.method === 'GET') {
        return { ok: true, status: 200, json: async () => ['Alice'] };
      }

      return { ok: true, status: 200, json: async () => ({}) };
    });

    global.fetch = fetchMock;

    render(
      <PhotoSharePanel
        photoID={42}
        token="abc123"
        initialSharedWith={['Alice']}
      />
    );

    expect(await screen.findByText('Alice')).toBeInTheDocument();

    const input = screen.getByPlaceholderText('Search friends to share with');
    await user.type(input, 'jo');

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/users/search?partialUsername=jo'),
      expect.objectContaining({ method: 'GET' })
    ));

    await user.click(await screen.findByRole('button', { name: 'John' }));
    expect(screen.getByText('John')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Share photo' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/photo/share',
        expect.objectContaining({
          method: 'PUT',
          headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
        })
      );
    });
  });
});
