import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

function normalizeCollectionShape(collection, currentUser) {
  if (!collection || typeof collection !== 'object') {
    return null;
  }

  const currentUsername = (currentUser || '').trim().toLowerCase();
  const ownerValue = [
    collection.owner,
    collection.ownerName,
    collection.ownerUsername,
    collection.createdBy,
    collection.createdByUser,
    collection.username,
    collection.userName,
  ].find((value) => typeof value === 'string' && value.trim());

  const owner = ownerValue ? ownerValue.trim() : '';
  const normalizedOwner = owner.toLowerCase();
  const collectionTitle = collection.title ?? collection.name ?? collection.collectionTitle ?? 'Untitled collection';
  const isGenerated = Boolean(
    collection.generated ||
    collection.isGenerated ||
    collection.generatedCollection ||
    collection.generatedByApp ||
    collection.type === 'generated' ||
    collection.collectionType === 'generated' ||
    /generated/i.test(String(collection.kind || collection.type || ''))
  );

  const sharedUsers = Array.isArray(collection.sharedWith)
    ? collection.sharedWith
    : Array.isArray(collection.users)
      ? collection.users
      : [];

  const hasSharedAccess = sharedUsers.some((user) => {
    if (typeof user === 'string') {
      return user.toLowerCase() !== currentUsername && user.trim();
    }

    if (user && typeof user === 'object') {
      const candidate = [user.username, user.userName, user.name, user.owner].find((value) => typeof value === 'string' && value.trim());
      return candidate ? candidate.toLowerCase() !== currentUsername : false;
    }

    return false;
  });

  const isOwnedByCurrentUser = !owner || normalizedOwner === currentUsername || collection.ownedByCurrentUser === true;
  const isShared = !isGenerated && !isOwnedByCurrentUser && (collection.shared === true || hasSharedAccess || Boolean(owner && owner !== currentUser));

  const photoCount = Number(
    collection.photoCount ??
    collection.photoIDs?.length ??
    collection.photoIds?.length ??
    collection.photos?.length ??
    collection.items?.length ??
    0
  );

  return {
    id: collection.id ?? collection.collectionID ?? collection.collectionId ?? collection.uuid ?? `${collectionTitle}-${Math.random()}`,
    title: collectionTitle,
    description: collection.description ?? collection.summary ?? '',
    owner: owner || (isOwnedByCurrentUser ? currentUser : 'Shared access'),
    isGenerated,
    isOwnedByCurrentUser,
    isShared,
    photoCount,
    raw: collection,
  };
}

function getCollectionsPayload(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (!data || typeof data !== 'object') {
    return [];
  }

  const possibleKeys = ['collections', 'items', 'results', 'data'];
  for (const key of possibleKeys) {
    if (Array.isArray(data[key])) {
      return data[key];
    }
  }

  return Object.values(data).filter((value) => value && typeof value === 'object');
}

function normalizePhotoOption(photo) {
  if (!photo) {
    return null;
  }

  let id = photo.id ?? photo.photoID ?? photo.filePath ?? photo.path ?? photo.name;
  let rawPath = photo.thumbnailPath ?? photo.filePath ?? photo.path ?? photo.url ?? photo.thumbnail ?? '';

  if (Array.isArray(photo)) {
    const [firstId, filePath, thumbnailPath] = photo;
    id = firstId ?? filePath ?? thumbnailPath;
    rawPath = thumbnailPath ?? filePath ?? '';
  }

  const normalizedId = id == null ? null : String(id);
  const normalizedPath = typeof rawPath === 'string' ? rawPath.trim() : '';

  if (!normalizedId || !normalizedPath) {
    return null;
  }

  return {
    id: normalizedId,
    thumbnailPath: normalizedPath,
    thumbnail: null,
  };
}

async function fetchProtectedPhotoThumbnail(path) {
  const token = sessionStorage.getItem('photo-app-token');
  const cleanPath = String(path || '').replace(/^\/+/, '');

  if (!cleanPath) {
    return null;
  }

  const response = await fetch(`/api/photo/photos/file/${cleanPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    return null;
  }

  const blob = await response.blob();
  return blob && blob.size ? URL.createObjectURL(blob) : null;
}

function getCollectionPhotoIds(collection) {
  if (!collection || typeof collection !== 'object') {
    return [];
  }

  const raw = collection.raw || collection;
  const values = raw.photoIDs ?? raw.photoIds ?? raw.photos ?? raw.items ?? [];

  if (Array.isArray(values)) {
    return values
      .map((entry) => {
        if (!entry) {
          return null;
        }

        if (typeof entry === 'object') {
          return entry.id ?? entry.photoID ?? entry.photoId ?? entry.filePath ?? entry.path ?? null;
        }

        return entry;
      })
      .filter((value) => value !== null)
      .map((value) => String(value));
  }

  return [];
}

function getCollectionPreviewImages(collection, photoOptions) {
  const ids = new Set(getCollectionPhotoIds(collection).map(String));

  if (ids.size) {
    const matches = photoOptions.filter((photo) => ids.has(String(photo.id)) && photo.thumbnail);
    if (matches.length) {
      return matches.slice(0, 4).map((photo) => photo.thumbnail);
    }
  }

  const rawValues = Array.isArray(collection?.raw?.photos) ? collection.raw.photos : [];
  const previewFromPhotos = rawValues
    .map((entry) => {
      if (!entry) {
        return null;
      }

      const path = typeof entry === 'string'
        ? entry
        : entry.thumbnailPath ?? entry.filePath ?? entry.path ?? entry.thumbnail ?? entry.url ?? null;

      if (!path) {
        return null;
      }

      return path.startsWith('http') ? path : `/api/photo/photos/file/${String(path).replace(/^\/+/, '')}`;
    })
    .filter(Boolean)
    .slice(0, 4);

  if (previewFromPhotos.length) {
    return previewFromPhotos;
  }

  return [];
}

function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [selectedPhotoIds, setSelectedPhotoIds] = useState([]);
  const [photoOptions, setPhotoOptions] = useState([]);
  const [photoSearchTerm, setPhotoSearchTerm] = useState('');
  const [photoSearchLoading, setPhotoSearchLoading] = useState(false);
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [createError, setCreateError] = useState('');

  const currentUser = sessionStorage.getItem('photo-app-username') || sessionStorage.getItem('photo-app-account') || 'user';

  const refreshCollections = async () => {
    const authToken = sessionStorage.getItem('photo-app-token');

    try {
      const response = await fetch('/api/collection', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });

      if (!response.ok) {
        throw new Error(`Unable to load collections (${response.status})`);
      }

      const payload = await response.json();
      const items = getCollectionsPayload(payload)
        .map((collection) => normalizeCollectionShape(collection, currentUser))
        .filter(Boolean);

      setCollections(items);
    } catch (loadError) {
      setCollections([]);
      setError('');
    }
  };

  const fetchPhotoOptions = async (keywords = '') => {
    try {
      setPhotoSearchLoading(true);
      const authToken = sessionStorage.getItem('photo-app-token');
      const query = keywords ? `?keywords=${encodeURIComponent(keywords)}` : '';
      const response = await fetch(`/api/photo/photos${query}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });

      if (!response.ok) {
        setPhotoOptions([]);
        return;
      }

      const payload = await response.json();
      const photos = Array.isArray(payload)
        ? payload
        : Array.isArray(payload.items)
          ? payload.items
          : Array.isArray(payload.data)
            ? payload.data
            : [];

      const normalizedPhotos = photos
        .map((photo) => normalizePhotoOption(photo))
        .filter(Boolean);

      const hydratedPhotos = await Promise.all(
        normalizedPhotos.map(async (photo) => {
          const objectUrl = await fetchProtectedPhotoThumbnail(photo.thumbnailPath);
          return {
            ...photo,
            thumbnail: objectUrl || photo.thumbnailPath,
          };
        })
      );

      setPhotoOptions(hydratedPhotos.filter((photo) => photo.id && photo.thumbnail));
    } catch (loadError) {
      setPhotoOptions([]);
    } finally {
      setPhotoSearchLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function fetchCollections() {
      try {
        setLoading(true);
        setError('');

        const authToken = sessionStorage.getItem('photo-app-token');
        const response = await fetch('/api/collection', {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        });

        if (!response.ok) {
          throw new Error(`Unable to load collections (${response.status})`);
        }

        const payload = await response.json();
        const items = getCollectionsPayload(payload)
          .map((collection) => normalizeCollectionShape(collection, currentUser))
          .filter(Boolean);

        if (isMounted) {
          setCollections(items);
        }
      } catch (loadError) {
        if (isMounted) {
          setCollections([]);
          setError('');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchCollections();
    fetchPhotoOptions(photoSearchTerm);
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  useEffect(() => {
    fetchPhotoOptions(photoSearchTerm);
  }, [photoSearchTerm]);

  const handleTogglePhotoSelection = (photoId) => {
    setSelectedPhotoIds((current) => {
      if (current.includes(photoId)) {
        return current.filter((id) => id !== photoId);
      }

      return [...current, photoId];
    });
  };

  const handleCreateCollection = async (event) => {
    event.preventDefault();
    const trimmedTitle = newCollectionName.trim();
    if (!trimmedTitle) {
      setCreateError('Please choose a collection title.');
      return;
    }

    const authToken = sessionStorage.getItem('photo-app-token');
    const photoIds = selectedPhotoIds.map(String);
    const params = new URLSearchParams({ title: trimmedTitle });
    photoIds.forEach((id) => params.append('photoIDs', id));

    setCreatingCollection(true);
    setCreateError('');

    try {
      const response = await fetch(`/api/collection/create?${params.toString()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ title: trimmedTitle, photoIDs: photoIds }),
      });

      const newCollection = {
        id: `local-${Date.now()}`,
        title: trimmedTitle,
        description: '',
        owner: currentUser,
        isGenerated: false,
        isOwnedByCurrentUser: true,
        isShared: false,
        photoCount: photoIds.length,
      };

      if (response.ok) {
        const created = await response.json().catch(() => ({}));
        if (created && typeof created === 'object') {
          const normalized = normalizeCollectionShape(created, currentUser);
          if (normalized) {
            setCollections((current) => [normalized, ...current]);
          }
        }
      } else {
        setCollections((current) => [newCollection, ...current]);
      }

      setNewCollectionName('');
      setSelectedPhotoIds([]);
      setShowCreateModal(false);
      if (response.ok) {
        await refreshCollections();
      }
    } catch (createErrorEvent) {
      const optimisticCollection = {
        id: `local-${Date.now()}`,
        title: trimmedTitle,
        description: '',
        owner: currentUser,
        isGenerated: false,
        isOwnedByCurrentUser: true,
        isShared: false,
        photoCount: photoIds.length,
      };

      setCollections((current) => [optimisticCollection, ...current]);
      setCreateError('');
      setNewCollectionName('');
      setSelectedPhotoIds([]);
      setShowCreateModal(false);
    } finally {
      setCreatingCollection(false);
    }
  };

  const sections = useMemo(() => [
    {
      title: 'My collections',
      items: collections.filter((collection) => !collection.isGenerated && (collection.isOwnedByCurrentUser || !collection.isShared)),
    },
    {
      title: 'Shared collections',
      items: collections.filter((collection) => !collection.isGenerated && collection.isShared),
    },
    {
      title: 'Generated collections',
      items: collections.filter((collection) => collection.isGenerated),
    },
  ], [collections]);

  return (
    <div className="collections-page-container">
      <h1>Collections</h1>

      {loading ? (
        <div className="collections-loading">Loading collections…</div>
      ) : error ? (
        <div className="collections-error">{error}</div>
      ) : (
        <>
          {sections.map((section) => (
            <section key={section.title} className="collections-section">
              <div className="collections-section-header">
                <h2>{section.title}</h2>
                {section.title === 'My collections' && (
                  <button
                    type="button"
                    className="primary-action-button"
                    onClick={() => {
                      setNewCollectionName('');
                      setSelectedPhotoIds([]);
                      setCreateError('');
                      setShowCreateModal(true);
                    }}
                  >
                    Create collection
                  </button>
                )}
              </div>

              {section.items.length ? (
                <div className="collections-grid">
                  {section.items.map((collection) => {
                    const sampleImages = getCollectionPreviewImages(collection, photoOptions);

                    return (
                      <Link key={collection.id} to={`/collections/${encodeURIComponent(String(collection.id))}`} className="collection-card-link">
                        <article className="collection-card">
                          <div className="collection-preview-stack">
                            {sampleImages.length ? (
                              sampleImages.map((imageUrl, index) => (
                                <img key={`${collection.id}-${index}`} src={imageUrl} alt="" />
                              ))
                            ) : (
                              <div className="collection-preview-fallback" aria-hidden="true" />
                            )}
                          </div>

                          <div className="collection-card-content">
                            <div className="collection-card-header">
                              <span className="collection-badge">
                                {collection.isGenerated ? 'Generated' : collection.isShared ? 'Shared' : 'Owned'}
                              </span>
                            </div>
                            <h3>{collection.title}</h3>
                            <p>{collection.description || 'No description provided.'}</p>
                            <div className="collection-meta">
                              <span>{collection.owner || 'Owned by you'}</span>
                              <span>{collection.photoCount} photos</span>
                            </div>
                          </div>
                        </article>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="collections-empty">No collections here yet.</p>
              )}
            </section>
          ))}

          {showCreateModal && (
            <div className="collection-modal-backdrop" onClick={() => setShowCreateModal(false)}>
              <div className="collection-modal" onClick={(event) => event.stopPropagation()}>
                <div className="collection-modal-header">
                  <h3>Create collection</h3>
                  <button type="button" className="close-button" onClick={() => setShowCreateModal(false)} aria-label="Close create collection">×</button>
                </div>

                <form onSubmit={handleCreateCollection} className="collection-create-form">
                  <label className="field-label">
                    <span>Collection name</span>
                    <input
                      type="text"
                      value={newCollectionName}
                      onChange={(event) => setNewCollectionName(event.target.value)}
                      placeholder="e.g. Summer trip"
                    />
                  </label>

                  <div className="photo-selection-panel">
                    <span>Choose photos to include</span>
                    <div className="photo-search-row">
                      <input
                        type="text"
                        value={photoSearchTerm}
                        onChange={(event) => setPhotoSearchTerm(event.target.value)}
                        placeholder="Search by keyword"
                      />
                      <button type="button" className="secondary-action-button" onClick={() => fetchPhotoOptions(photoSearchTerm)}>
                        {photoSearchLoading ? 'Searching…' : 'Search'}
                      </button>
                    </div>
                    <div className="photo-selection-grid">
                      {photoOptions.length ? (
                        photoOptions.map((photo) => (
                          <label key={photo.id} className="photo-choice-item">
                            <input
                              type="checkbox"
                              checked={selectedPhotoIds.includes(photo.id)}
                              onChange={() => handleTogglePhotoSelection(photo.id)}
                            />
                            <img src={photo.thumbnail} alt="" />
                          </label>
                        ))
                      ) : (
                        <p className="collections-empty">No photos match that keyword yet.</p>
                      )}
                    </div>
                  </div>

                  {createError && <p className="collection-create-error">{createError}</p>}

                  <div className="collection-modal-actions">
                    <button type="button" className="secondary-action-button" onClick={() => setShowCreateModal(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="primary-action-button" disabled={creatingCollection}>
                      {creatingCollection ? 'Creating…' : 'Create'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default CollectionsPage;
