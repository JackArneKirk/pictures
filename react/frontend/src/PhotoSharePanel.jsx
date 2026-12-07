import React, { useEffect, useMemo, useRef, useState } from 'react';

const normalizeShareSuggestions = (payload) => {
  if (!payload) {
    return [];
  }

  const list = Array.isArray(payload) ? payload : Array.isArray(payload.users) ? payload.users : [];

  return list
    .map((entry) => {
      if (typeof entry === 'string') {
        return entry.trim();
      }

      if (entry && typeof entry === 'object') {
        const name = [entry.username, entry.userName, entry.name, entry.displayName]
          .find((value) => typeof value === 'string' && value.trim());
        return typeof name === 'string' ? name.trim() : '';
      }

      return '';
    })
    .filter(Boolean);
};

export function PhotoSharePanel({ photoID, token, initialSharedWith = [] }) {
  const [sharedWith, setSharedWith] = useState(Array.isArray(initialSharedWith) ? initialSharedWith : []);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef(null);

  const authToken = token || sessionStorage.getItem('photo-app-token');

  const readSavedFriends = () => {
    try {
      const saved = window.localStorage.getItem('photo-app-account-settings');
      if (!saved) {
        return [];
      }

      const parsed = JSON.parse(saved);
      const list = Array.isArray(parsed?.friends)
        ? parsed.friends
        : Array.isArray(parsed?.friendsList)
          ? parsed.friendsList
          : [];

      return list
        .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
        .filter(Boolean);
    } catch (readError) {
      console.warn('Could not read saved friends for photo sharing', readError);
      return [];
    }
  };

  const allSelected = useMemo(
    () => Array.from(new Set([...sharedWith, ...selectedUsers].filter(Boolean))),
    [sharedWith, selectedUsers]
  );

  const visibleSuggestions = useMemo(
    () => suggestions.filter((name) => !allSelected.includes(name)),
    [suggestions, allSelected]
  );

  const fetchSharedWith = async () => {
    if (!photoID || !authToken) {
      setSharedWith([]);
      return;
    }

    try {
      const response = await fetch(`/api/photo/photo/share?photoID=${encodeURIComponent(photoID)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (!response.ok) {
        setSharedWith([]);
        return;
      }

      const payload = await response.json();
      const names = Array.isArray(payload) ? payload : [];
      setSharedWith(names.filter((name) => typeof name === 'string' && name.trim()));
    } catch (loadError) {
      console.warn('Unable to load shared users for this photo', loadError);
      setSharedWith([]);
    }
  };

  useEffect(() => {
    if (!photoID) {
      setSharedWith([]);
      return;
    }

    if (initialSharedWith.length > 0 && sharedWith.length === 0) {
      setSharedWith(initialSharedWith.filter((name) => typeof name === 'string' && name.trim()));
    }

    fetchSharedWith();
  }, [photoID, authToken]);

  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      const friendList = readSavedFriends();
      const matches = friendList.filter((name) => name.toLowerCase().includes(trimmed.toLowerCase()));
      setSuggestions(matches.slice(0, 8));
      setIsLoading(false);
    }, 100);

    setIsLoading(true);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [inputValue]);

  const addUsername = (username) => {
    const trimmed = username.trim();
    if (!trimmed || allSelected.includes(trimmed)) {
      return;
    }

    setSelectedUsers((previous) => (previous.includes(trimmed) ? previous : [...previous, trimmed]));
    setInputValue('');
    setSuggestions([]);
  };

  const removeSelectedUsername = (username) => {
    setSelectedUsers((previous) => previous.filter((entry) => entry !== username));
  };

  const handleSubmit = async () => {
    if (!photoID || selectedUsers.length === 0 || !authToken) {
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        people: Array.from(new Set(selectedUsers.map((name) => name.trim()).filter(Boolean))),
        photos: [photoID],
      };

      const response = await fetch('/api/photo/photo/share', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setError('Unable to share this photo right now.');
        return;
      }

      setSharedWith((previous) => Array.from(new Set([...previous, ...payload.people])));
      setSelectedUsers([]);
      setInputValue('');
      setSuggestions([]);
    } catch (submitError) {
      console.warn('Could not share the photo', submitError);
      setError('Unable to share this photo right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const revokeShare = async (username) => {
    if (!photoID || !authToken || !username) {
      return;
    }

    try {
      const response = await fetch('/api/photo/photo/share', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          people: [username],
          photos: [photoID],
        }),
      });

      if (!response.ok) {
        return;
      }

      setSharedWith((previous) => previous.filter((entry) => entry !== username));
      setSelectedUsers((previous) => previous.filter((entry) => entry !== username));
    } catch (removeError) {
      console.warn('Could not revoke share from this user', removeError);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Enter') {
      return;
    }

    event.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) {
      return;
    }

    if (visibleSuggestions.length > 0) {
      addUsername(visibleSuggestions[0]);
      return;
    }

    addUsername(trimmed);
  };

  const stopModalClick = (event) => {
    event.stopPropagation();
  };

  return (
    <aside className="photo-share-panel" onClick={stopModalClick} onMouseDown={stopModalClick}>
      <div className="photo-share-header">
        <h3>Shared with</h3>
      </div>

      <div className="photo-share-list" aria-live="polite">
        {sharedWith.length === 0 ? (
          <div className="photo-share-empty">No one has access yet</div>
        ) : (
          sharedWith.map((name) => (
            <div key={name} className="photo-share-row">
              <button
                type="button"
                className="photo-share-remove"
                onClick={() => revokeShare(name)}
                aria-label={`Remove ${name} from shared list`}
                title={`Remove ${name}`}
              >
                ×
              </button>
              <span>{name}</span>
            </div>
          ))
        )}
      </div>

      {selectedUsers.length > 0 && (
        <div className="photo-share-pending">
          <div className="photo-share-subheading">Ready to add</div>
          {selectedUsers.map((name) => (
            <div key={`pending-${name}`} className="photo-share-row photo-share-row--pending">
              <button
                type="button"
                className="photo-share-remove"
                onClick={() => removeSelectedUsername(name)}
                aria-label={`Remove ${name} before sharing`}
                title={`Remove ${name}`}
              >
                ×
              </button>
              <span>{name}</span>
            </div>
          ))}
        </div>
      )}

      <div className="photo-share-search-field">
        <input
          type="text"
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search friends to share with"
          autoComplete="off"
          aria-label="Search friends to share with"
        />

        {isLoading && <div className="photo-share-status">searching...</div>}

        {visibleSuggestions.length > 0 && (
          <ul className="photo-share-suggestions" role="listbox">
            {visibleSuggestions.map((name) => (
              <li key={name}>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => addUsername(name)}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <div className="photo-share-error">{error}</div>}

      <button
        type="button"
        className="photo-share-submit"
        onClick={handleSubmit}
        disabled={submitting || selectedUsers.length === 0}
      >
        {submitting ? 'Sharing...' : 'Share photo'}
      </button>
    </aside>
  );
}

export default PhotoSharePanel;
