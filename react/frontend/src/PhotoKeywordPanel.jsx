import React, { useEffect, useMemo, useState } from 'react';

const normalizeTags = (payload) => {
  if (!payload) {
    return [];
  }

  const list = Array.isArray(payload) ? payload : [];

  return list
    .map((entry) => {
      if (typeof entry === 'string') {
        return entry.trim();
      }

      if (entry && typeof entry === 'object') {
        const tagName = [entry.name, entry.tagName, entry.keyword, entry.tag, entry.value]
          .find((value) => typeof value === 'string' && value.trim());

        return typeof tagName === 'string' ? tagName.trim() : '';
      }

      return '';
    })
    .filter(Boolean);
};

export function PhotoKeywordPanel({ photoID, token }) {
  const [tags, setTags] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const authToken = token || sessionStorage.getItem('photo-app-token');

  useEffect(() => {
    if (!photoID || !authToken) {
      setTags([]);
      return;
    }

    const loadTags = async () => {
      try {
        const response = await fetch(`/api/photo/tags?photoID=${encodeURIComponent(photoID)}`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (!response.ok) {
          setTags([]);
          return;
        }

        const payload = await response.json();
        setTags(normalizeTags(payload));
      } catch (loadError) {
        console.warn('Failed to load photo keywords', loadError);
        setTags([]);
      }
    };

    loadTags();
  }, [photoID, authToken]);

  const handleSubmit = async () => {
    const keywords = inputValue
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    if (!photoID || keywords.length === 0 || !authToken) {
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/photo/tags', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([{ tagNames: keywords, photoID }]),
      });

      if (!response.ok) {
        setError('Unable to add keywords right now.');
        return;
      }

      setTags((previous) => Array.from(new Set([...previous, ...keywords])));
      setInputValue('');
    } catch (submitError) {
      console.warn('Could not add keyword', submitError);
      setError('Unable to add keywords right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stopModalClick = (event) => {
    event.stopPropagation();
  };

  return (
    <aside className="photo-keyword-panel" onClick={stopModalClick} onMouseDown={stopModalClick}>
      <div className="photo-share-header">
        <h3>Keywords</h3>
      </div>

      <div className="photo-share-list" aria-live="polite">
        {tags.length === 0 ? (
          <div className="photo-share-empty">No keywords yet</div>
        ) : (
          tags.map((tag) => (
            <div key={tag} className="photo-share-row">
              <span>{tag}</span>
            </div>
          ))
        )}
      </div>

      <div className="photo-share-search-field">
        <input
          type="text"
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Add keywords"
          autoComplete="off"
          aria-label="Add keywords"
        />
      </div>

      {error && <div className="photo-share-error">{error}</div>}

      <button
        type="button"
        className="photo-share-submit"
        onClick={handleSubmit}
        disabled={isSubmitting || inputValue.trim().length === 0}
      >
        {isSubmitting ? 'Saving...' : 'Add keywords'}
      </button>
    </aside>
  );
}

export default PhotoKeywordPanel;
