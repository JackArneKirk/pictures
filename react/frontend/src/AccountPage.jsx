import React, { useEffect, useMemo, useRef, useState } from 'react';
import './AccountPage.css';

const colorOptions = [
  { value: '#f8d7e9', label: 'Blush' },
  { value: '#dcefff', label: 'Sky' },
  { value: '#f7efc2', label: 'Lemon' },
  { value: '#d4f3e2', label: 'Mint' },
  { value: '#e8d4ff', label: 'Lavender' },
  { value: '#ffe6d6', label: 'Peach' },
];

const STORAGE_KEY = 'photo-app-account-settings';

function shadeHexColor(hex, amount) {
  const safeHex = hex.replace('#', '');
  const normalized = safeHex.length === 3
    ? safeHex.split('').map((char) => char + char).join('')
    : safeHex;

  const value = Number.parseInt(normalized, 16);
  const r = Math.max(0, Math.min(255, (value >> 16) * (1 - amount)));
  const g = Math.max(0, Math.min(255, (((value >> 8) & 0xff) * (1 - amount))));
  const b = Math.max(0, Math.min(255, ((value & 0xff) * (1 - amount))));

  return `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

function parseList(value) {
  return value
    .split(/\n|,|;/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildList(value) {
  return Array.isArray(value) ? value.join(', ') : value;
}

function stripHtml(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUserSuggestions(value) {
  if (Array.isArray(value)) {
    return value
      .map((entry) => typeof entry === 'string' ? entry.trim() : String(entry || '').trim())
      .filter((entry) => entry && !entry.startsWith('<') && !entry.includes('>'));
  }

  if (value && typeof value === 'object') {
    const candidates = [
      value.users,
      value.usernames,
      value.results,
      value.data,
      value.items,
    ];

    for (const candidate of candidates) {
      const normalized = normalizeUserSuggestions(candidate);
      if (normalized.length) {
        return normalized;
      }
    }
  }

  if (typeof value === 'string') {
    const cleaned = stripHtml(value);
    if (!cleaned) return [];

    const names = cleaned
      .split(/[\r\n,]+|\s{2,}/)
      .map((entry) => entry.trim())
      .filter((entry) => entry && !entry.startsWith('<') && !entry.includes('>'))
      .filter((entry) => /^[a-zA-Z0-9_.-]+$/.test(entry));

    return Array.from(new Set(names));
  }

  return [];
}

function UserAutocompleteField({ label, field, value, onChange, token, relationshipType, refreshRelationships }) {
  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const debounceRef = useRef(null);

  const availableSuggestions = useMemo(
    () => suggestions.filter((name) => !value.includes(name)),
    [suggestions, value]
  );

  useEffect(() => {
    if (inputValue.trim().length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      const authToken = token || sessionStorage.getItem('photo-app-token');
      if (!authToken) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      try {
        setIsLoading(true);
        const response = await fetch(`/api/auth/users/search?partialUsername=${encodeURIComponent(inputValue.trim())}&numResults=5`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (!response.ok || !response.status || response.status < 200 || response.status >= 300) {
          setSuggestions([]);
          setIsOpen(false);
          return;
        }

        const contentType = response.headers.get('content-type') || '';
        const text = await response.text();
        if (!text || text.trim() === '') {
          setSuggestions([]);
          setIsOpen(false);
          return;
        }

        let json = [];
        if (contentType.includes('application/json')) {
          try {
            json = JSON.parse(text);
          } catch (parseError) {
            console.warn('User search response was not valid JSON', text);
            json = [];
          }
        } else {
          try {
            json = JSON.parse(text);
          } catch {
            json = normalizeUserSuggestions(text);
          }
        }

        const matches = normalizeUserSuggestions(json);
        setSuggestions(matches);
        setIsOpen(matches.length > 0 || isLoading);
      } catch (error) {
        console.warn('User search failed', error);
        setSuggestions([]);
        setIsOpen(true);
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [inputValue, token]);

  const addUsername = async (username) => {
    const trimmed = username.trim();
    if (!trimmed || value.includes(trimmed)) {
      return;
    }

    const authToken = token || sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    const endpoint = relationshipType === 'blocked' ? '/api/auth/users/blocked' : '/api/auth/users/blocked';
    const payload = relationshipType === 'blocked'
      ? { userToBlock: trimmed }
      : { userToBlock: trimmed };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        return;
      }

      if (refreshRelationships && typeof refreshRelationships === 'function') {
        await refreshRelationships();
      } else {
        onChange([...value, trimmed]);
      }
      setInputValue('');
      setSuggestions([]);
      setIsOpen(false);
    } catch (error) {
      console.warn(`Failed to add ${relationshipType} user`, error);
    }
  };

  const removeUsername = async (username) => {
    const authToken = token || sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    const endpoint = '/api/auth/users/blocked';
    const payload = { userToBlock: username };

    try {
      const response = await fetch(endpoint, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        return;
      }

      if (refreshRelationships && typeof refreshRelationships === 'function') {
        await refreshRelationships();
      } else {
        onChange(value.filter((entry) => entry !== username));
      }
    } catch (error) {
      console.warn(`Failed to remove ${relationshipType} user`, error);
    }
  };

  return (
    <div className="form-group">
      <label htmlFor={field}>{label}</label>
      <div className="autocomplete-field">
        <div className="autocomplete-bar">
          <input
            id={field}
            type="text"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            onFocus={() => setIsOpen(availableSuggestions.length > 0 || isLoading)}
            onBlur={() => {
              window.setTimeout(() => setIsOpen(false), 120);
            }}
            placeholder="Type a username"
            autoComplete="off"
          />
        </div>

        {isOpen && (
          <ul className="autocomplete-list" role="listbox">
            {isLoading ? (
              <li className="autocomplete-empty">loading...</li>
            ) : null}

            {!isLoading && availableSuggestions.length === 0 ? (
              <li className="autocomplete-empty no-users-found">no users found</li>
            ) : null}

            {!isLoading && availableSuggestions.map((username) => (
              <li key={username}>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => addUsername(username)}>
                  {username}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="relationship-list" aria-live="polite">
          {value.length === 0 ? (
            <div className="relationship-empty">No users added yet</div>
          ) : (
            value.map((username) => (
              <div key={username} className="relationship-row">
                <span>{username}</span>
                <button
                  type="button"
                  className="relationship-remove"
                  onClick={() => removeUsername(username)}
                  aria-label={`Remove ${username}`}
                  title={`Remove ${username}`}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function FriendRequestManager({ token, sentFriendRequests, receivedFriendRequests, refreshRelationships, onAcceptFriend }) {
  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const debounceRef = useRef(null);

  const availableSuggestions = useMemo(
    () => suggestions.filter((name) => ![...sentFriendRequests, ...receivedFriendRequests].includes(name)),
    [suggestions, sentFriendRequests, receivedFriendRequests]
  );

  useEffect(() => {
    if (inputValue.trim().length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      const authToken = token || sessionStorage.getItem('photo-app-token');
      if (!authToken) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      try {
        setIsLoading(true);
        const response = await fetch(`/api/auth/users/search?partialUsername=${encodeURIComponent(inputValue.trim())}&numResults=5`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (!response.ok || !response.status || response.status < 200 || response.status >= 300) {
          setSuggestions([]);
          setIsOpen(false);
          return;
        }

        const contentType = response.headers.get('content-type') || '';
        const text = await response.text();
        if (!text || text.trim() === '') {
          setSuggestions([]);
          setIsOpen(false);
          return;
        }

        let json = [];
        if (contentType.includes('application/json')) {
          try {
            json = JSON.parse(text);
          } catch {
            json = [];
          }
        } else {
          try {
            json = JSON.parse(text);
          } catch {
            json = normalizeUserSuggestions(text);
          }
        }

        const matches = normalizeUserSuggestions(json);
        setSuggestions(matches);
        setIsOpen(matches.length > 0 || isLoading);
      } catch (error) {
        console.warn('User search failed', error);
        setSuggestions([]);
        setIsOpen(true);
      } finally {
        setIsLoading(false);
      }
    }, 250);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [inputValue, token]);

  const addFriendRequest = async (username) => {
    const trimmed = username.trim();
    if (!trimmed || [...sentFriendRequests, ...receivedFriendRequests].includes(trimmed)) {
      return;
    }

    const authToken = token || sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const response = await fetch('/api/auth/users/friend-requests', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userToBefriend: trimmed }),
      });

      if (!response.ok) {
        return;
      }

      if (refreshRelationships && typeof refreshRelationships === 'function') {
        await refreshRelationships();
      }
      setInputValue('');
      setSuggestions([]);
      setIsOpen(false);
    } catch (error) {
      console.warn('Failed to create friend request', error);
    }
  };

  const removeFriendRequest = async (username, isReceivedRequest) => {
    const authToken = token || sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const response = await fetch('/api/auth/users/friend-requests', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userToBefriend: username }),
      });

      if (!response.ok) {
        return;
      }

      if (refreshRelationships && typeof refreshRelationships === 'function') {
        await refreshRelationships();
      }
    } catch (error) {
      console.warn('Failed to delete friend request', error);
    }
  };

  const acceptFriendRequest = async (username) => {
    const authToken = token || sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const response = await fetch('/api/auth/users/friends', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userToBefriend: username }),
      });

      if (!response.ok) {
        return;
      }

      if (refreshRelationships && typeof refreshRelationships === 'function') {
        await refreshRelationships();
      }

      if (typeof onAcceptFriend === 'function') {
        onAcceptFriend(username);
      }
    } catch (error) {
      console.warn('Failed to accept friend request', error);
    }
  };

  return (
    <div className="form-group">
      <label>Friend requests</label>
      <div className="friend-request-manager">
        <div className="autocomplete-field friend-request-search-field">
          <div className="autocomplete-bar">
            <input
              type="text"
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              onFocus={() => setIsOpen(availableSuggestions.length > 0 || isLoading)}
              onBlur={() => {
                window.setTimeout(() => setIsOpen(false), 120);
              }}
              placeholder="Search for a user to add"
              autoComplete="off"
            />
          </div>

          {isOpen && (
            <ul className="autocomplete-list" role="listbox">
              {isLoading ? (
                <li className="autocomplete-empty">loading...</li>
              ) : null}

              {!isLoading && availableSuggestions.length === 0 ? (
                <li className="autocomplete-empty no-users-found">no users found</li>
              ) : null}

              {!isLoading && availableSuggestions.map((username) => (
                <li key={username}>
                  <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => addFriendRequest(username)}>
                    {username}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="request-grid">
          <div className="request-box">
            <h4>Sent requests</h4>
            <div className="relationship-list">
              {sentFriendRequests.length === 0 ? (
                <div className="relationship-empty">No sent requests</div>
              ) : (
                sentFriendRequests.map((username) => (
                  <div key={username} className="relationship-row">
                    <span>{username}</span>
                    <button
                      type="button"
                      className="relationship-remove"
                      onClick={() => removeFriendRequest(username, false)}
                      aria-label={`Delete sent friend request for ${username}`}
                      title={`Delete sent friend request for ${username}`}
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="request-box">
            <h4>Received requests</h4>
            <div className="relationship-list">
              {receivedFriendRequests.length === 0 ? (
                <div className="relationship-empty">No received requests</div>
              ) : (
                receivedFriendRequests.map((username) => (
                  <div key={username} className="relationship-row request-row">
                    <span>{username}</span>
                    <div className="request-actions">
                      <button type="button" className="accept-button" onClick={() => acceptFriendRequest(username)}>
                        Accept
                      </button>
                      <button
                        type="button"
                        className="relationship-remove"
                        onClick={() => removeFriendRequest(username, true)}
                        aria-label={`Delete received friend request from ${username}`}
                        title={`Delete received friend request from ${username}`}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const [settings, setSettings] = useState({
    username: '',
    password: '',
    backgroundColor: '#f8d7e9',
    blockedUsers: [],
    friends: [],
    sentFriendRequests: [],
    receivedFriendRequests: [],
  });

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setSettings(JSON.parse(saved));
      } catch (error) {
        console.warn('Could not parse saved account settings', error);
      }
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    document.documentElement.style.setProperty('--theme-color', settings.backgroundColor);
    document.documentElement.style.setProperty('--theme-color-dark', shadeHexColor(settings.backgroundColor, 0.58));
  }, [settings]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleListChange = (field) => (event) => {
    setSettings((prev) => ({ ...prev, [field]: parseList(event.target.value) }));
  };

  const handleColorSelect = (color) => {
    setSettings((prev) => ({ ...prev, backgroundColor: color }));
  };

  const handleAcceptFriend = (username) => {
    setSettings((prev) => ({
      ...prev,
      friends: Array.from(new Set([...prev.friends, username])).sort(),
      receivedFriendRequests: prev.receivedFriendRequests.filter((entry) => entry !== username),
    }));
  };

  const removeFriend = async (username) => {
    const authToken = sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const response = await fetch('/api/auth/users/friends', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userToBefriend: username }),
      });

      if (!response.ok) {
        return;
      }

      setSettings((prev) => ({
        ...prev,
        friends: prev.friends.filter((entry) => entry !== username),
      }));

      if (typeof loadRelationshipLists === 'function') {
        await loadRelationshipLists();
      }
    } catch (error) {
      console.warn('Failed to remove friend', error);
    }
  };

  const loadRelationshipLists = async () => {
    const authToken = sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const [friendsResponse, blockedResponse] = await Promise.all([
        fetch('/api/auth/friend', {
          method: 'GET',
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch('/api/auth/blocked', {
          method: 'GET',
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);

      const parseRelationshipResponse = async (response) => {
        if (!response.ok) {
          return [];
        }

        const text = await response.text();
        if (!text || !text.trim()) {
          return [];
        }

        try {
          const parsed = JSON.parse(text);
          return normalizeUserSuggestions(parsed);
        } catch {
          return normalizeUserSuggestions(text);
        }
      };

      const friends = await parseRelationshipResponse(friendsResponse);
      const blockedUsers = await parseRelationshipResponse(blockedResponse);

      setSettings((prev) => ({
        ...prev,
        friends,
        blockedUsers,
      }));
    } catch (error) {
      console.warn('Failed to load relationship lists', error);
    }
  };

  const serializeSettings = (nextSettings) => {
    const normalizedColour = nextSettings.backgroundColor
      ? {
          '#f8d7e9': 'BLUSH_f8d7e9',
          '#dcefff': 'SKY_dcefff',
          '#f7efc2': 'LEMON_f7efc2',
          '#d4f3e2': 'MINT_d4f3e2',
          '#e8d4ff': 'LAVENDER_e8d4ff',
          '#ffe6d6': 'PEACH_ffe6d6',
        }[nextSettings.backgroundColor] || 'BLUSH_f8d7e9'
      : 'BLUSH_f8d7e9';

    return {
      username: nextSettings.username || '',
      password: nextSettings.password || '',
      colour: normalizedColour,
      pictureID: 0,
    };
  };

  const loadAccountSettings = async () => {
    const authToken = sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const response = await fetch('/api/auth/settings', {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (!response.ok) {
        return;
      }

      const text = await response.text();
      if (!text || !text.trim()) {
        return;
      }

      const payload = JSON.parse(text);
      const savedColour = payload.colour || payload.colourCode || payload.backgroundColor || '#f8d7e9';
      const colourMap = {
        BLUSH_f8d7e9: '#f8d7e9',
        SKY_dcefff: '#dcefff',
        LEMON_f7efc2: '#f7efc2',
        MINT_d4f3e2: '#d4f3e2',
        LAVENDER_e8d4ff: '#e8d4ff',
        PEACH_ffe6d6: '#ffe6d6',
      };

      const parseNames = (value) => {
        if (typeof value === 'string') {
          return value.split(/[\r\n,;]+/).map((item) => item.trim()).filter(Boolean);
        }
        return Array.isArray(value) ? value : [];
      };

      setSettings((prev) => ({
        ...prev,
        username: payload.username || prev.username,
        backgroundColor: colourMap[savedColour] || prev.backgroundColor,
        blockedUsers: parseNames(payload.blockedUsers ?? prev.blockedUsers),
        friends: parseNames(payload.friends ?? prev.friends),
        sentFriendRequests: parseNames(payload.sentFriendRequests ?? prev.sentFriendRequests),
        receivedFriendRequests: parseNames(payload.receivedFriendRequests ?? prev.receivedFriendRequests),
      }));
    } catch (error) {
      console.warn('Failed to load account settings', error);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const authToken = sessionStorage.getItem('photo-app-token');
    if (!authToken) {
      return;
    }

    try {
      const response = await fetch('/api/auth/settings', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(serializeSettings(settings)),
      });

      if (!response.ok) {
        console.warn('Failed to save settings', response.status);
        return;
      }

      await loadRelationshipLists();
      await loadAccountSettings();
    } catch (error) {
      console.warn('Error saving settings', error);
    }
  };

  useEffect(() => {
    loadRelationshipLists();
    loadAccountSettings();
  }, []);

  return (
    <div className="account-page-shell">
      <div className="account-panel">
        <h1>Account Settings</h1>
        <p className="account-description">
          Update your account details, preview a pastel page background, and manage user relationships.
        </p>

        <form className="account-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={settings.username}
              onChange={handleChange('username')}
              placeholder="Your username"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={settings.password}
              onChange={handleChange('password')}
              placeholder="New password"
            />
          </div>

          <div className="form-group">
            <label>Default background colour</label>
            <div className="color-options">
              {colorOptions.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={`color-swatch ${settings.backgroundColor === color.value ? 'selected' : ''}`}
                  style={{ backgroundColor: color.value }}
                  onClick={() => handleColorSelect(color.value)}
                >
                  <span>{color.label}</span>
                </button>
              ))}
            </div>
          </div>

          <UserAutocompleteField
            label="Blocked users"
            field="blockedUsers"
            value={settings.blockedUsers}
            onChange={(value) => setSettings((prev) => ({ ...prev, blockedUsers: value }))}
            token={sessionStorage.getItem('photo-app-token')}
            relationshipType="blocked"
            refreshRelationships={loadRelationshipLists}
          />

          <div className="form-group">
            <label>Friends</label>
            <div className="autocomplete-field">
              <div className="relationship-list" aria-live="polite">
                {settings.friends.length === 0 ? (
                  <div className="relationship-empty">No friends yet</div>
                ) : (
                  settings.friends.map((username) => (
                    <div key={username} className="relationship-row">
                      <span>{username}</span>
                      <button
                        type="button"
                        className="relationship-remove"
                        onClick={() => removeFriend(username)}
                        aria-label={`Remove ${username}`}
                        title={`Remove ${username}`}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <FriendRequestManager
            token={sessionStorage.getItem('photo-app-token')}
            sentFriendRequests={settings.sentFriendRequests}
            receivedFriendRequests={settings.receivedFriendRequests}
            refreshRelationships={loadRelationshipLists}
            onAcceptFriend={handleAcceptFriend}
          />

          <button type="submit" className="save-button">
            Save settings
          </button>
        </form>
      </div>
    </div>
  );
}
