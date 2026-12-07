import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Photos.css';

const MAX_REQUEST_SIZE = 20 * 1024 * 1024;
const SAFETY_MARGIN = 0.9;

function normalizeCollections(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];

  for (const key of ['collections', 'items', 'results', 'data']) {
    if (Array.isArray(payload[key])) return payload[key];
  }

  return Object.values(payload).filter((value) => value && typeof value === 'object');
}

function getCollectionTitle(collection) {
  return collection.title ?? collection.name ?? collection.collectionTitle ?? 'Untitled collection';
}

function getCollectionId(collection) {
  return collection.id ?? collection.collectionID ?? collection.collectionId ?? null;
}

function normalizeUploadResponse(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];

  for (const key of ['photos', 'items', 'results', 'data', 'uploads']) {
    if (Array.isArray(payload[key])) return payload[key];
  }

  return [payload];
}

function getUploadedPhotoId(upload) {
  if (!upload || typeof upload !== 'object') return null;
  return upload.photoID ?? upload.photoId ?? upload.id ?? null;
}

export default function AdvancedBulkUpload() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem('photo-app-token');
  const [files, setFiles] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [keywordText, setKeywordText] = useState('');
  const [collections, setCollections] = useState([]);
  const [selectedCollectionIds, setSelectedCollectionIds] = useState([]);
  const [newCollectionText, setNewCollectionText] = useState('');
  const [newCollections, setNewCollections] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [fileStatus, setFileStatus] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);

  const totalSize = useMemo(
    () => files.reduce((total, file) => total + file.size, 0),
    [files]
  );

  useEffect(() => {
    const loadCollections = async () => {
      try {
        const response = await fetch('/api/collection', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!response.ok) return;

        const payload = await response.json();
        setCollections(normalizeCollections(payload).filter((collection) => getCollectionId(collection) !== null || getCollectionTitle(collection)));
      } catch (loadError) {
        console.warn('Could not load collections', loadError);
      }
    };

    loadCollections();
  }, [token]);

  const createBatches = (filesToBatch) => {
    const batches = [];
    let batch = [];
    let batchSize = 0;
    const limit = MAX_REQUEST_SIZE * SAFETY_MARGIN;

    for (const file of filesToBatch) {
      if (batch.length > 0 && batchSize + file.size > limit) {
        batches.push(batch);
        batch = [file];
        batchSize = file.size;
      } else {
        batch.push(file);
        batchSize += file.size;
      }
    }

    if (batch.length > 0) batches.push(batch);
    return batches;
  };

  const addKeywords = () => {
    const parsed = keywordText.split(',').map((value) => value.trim()).filter(Boolean);
    if (!parsed.length) return;
    setKeywords((current) => Array.from(new Set([...current, ...parsed])));
    setKeywordText('');
  };

  const addNewCollections = () => {
    const parsed = newCollectionText.split(',').map((value) => value.trim()).filter(Boolean);
    if (!parsed.length) return;
    setNewCollections((current) => Array.from(new Set([...current, ...parsed])));
    setNewCollectionText('');
  };

  const removeKeyword = (keyword) => {
    setKeywords((current) => current.filter((value) => value !== keyword));
  };

  const removeNewCollection = (title) => {
    setNewCollections((current) => current.filter((value) => value !== title));
  };

  const toggleCollection = (id) => {
    const normalizedId = String(id);
    setSelectedCollectionIds((current) => current.includes(normalizedId)
      ? current.filter((value) => value !== normalizedId)
      : [...current, normalizedId]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!files.length) {
      setError('Please select at least one photo.');
      return;
    }

    setUploading(true);
    setCompleted(false);
    setFileStatus({});

    const uploadedPhotoIds = [];
    let successCount = 0;
    let failureCount = 0;

    try {
      const batches = createBatches(files);

      for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
        const batch = batches[batchIndex];

        batch.forEach((file) => {
          setFileStatus((current) => ({ ...current, [file.name]: `Uploading batch ${batchIndex + 1}/${batches.length}` }));
        });

        const formData = new FormData();
        batch.forEach((file) => formData.append('file', file));
        formData.append('metadata', JSON.stringify(batch.map(() => ({}))));

        try {
          const response = await fetch('/api/photo/photos', {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData,
          });

          if (!response.ok) {
            throw new Error(`Upload failed (${response.status})`);
          }

          const payload = normalizeUploadResponse(await response.json());
          const batchIds = payload.map(getUploadedPhotoId).filter((id) => id !== null);
          batchIds.forEach((id) => uploadedPhotoIds.push(id));

          batch.forEach((file) => {
            setFileStatus((current) => ({ ...current, [file.name]: 'Uploaded' }));
          });
          successCount += batch.length;
        } catch (uploadError) {
          batch.forEach((file) => {
            setFileStatus((current) => ({ ...current, [file.name]: 'Failed' }));
          });
          failureCount += batch.length;
          console.error(uploadError);
        }
      }

      const uniquePhotoIds = Array.from(new Set(uploadedPhotoIds.map(String))).map((id) => {
        const numericId = Number(id);
        return Number.isFinite(numericId) ? numericId : id;
      });

      if (uniquePhotoIds.length > 0 && keywords.length > 0) {
        const tagPayload = uniquePhotoIds.map((photoID) => ({ photoID, tagNames: keywords }));
        const tagResponse = await fetch('/api/photo/tags', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(tagPayload),
        });
        if (!tagResponse.ok) {
          setError('Photos uploaded, but keywords could not be added.');
        }
      }

      const selectedCollections = collections.filter((collection) =>
        selectedCollectionIds.includes(String(getCollectionId(collection)))
      );

      const collectionNames = [
        ...newCollections,
        ...selectedCollections.map(getCollectionTitle),
      ].filter((title, index, titles) => titles.indexOf(title) === index);

      if (uniquePhotoIds.length > 0) {
        for (const title of collectionNames) {
          const params = new URLSearchParams({ title });
          uniquePhotoIds.forEach((id) => params.append('photoIDs', String(id)));

          const collectionResponse = await fetch(`/api/collection/create?${params.toString()}`, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ title, photoIDs: uniquePhotoIds.map(String) }),
          });

          if (!collectionResponse.ok) {
            setError((current) => current || `Photos uploaded, but collection “${title}” could not be updated.`);
          }
        }
      }

      let summary = `Upload complete: ${successCount} succeeded`;
      if (failureCount > 0) summary += `, ${failureCount} failed`;
      if (uniquePhotoIds.length > 0 && keywords.length > 0 && !error) {
        summary += `; keywords applied to ${uniquePhotoIds.length} photo${uniquePhotoIds.length === 1 ? '' : 's'}`;
      }
      setMessage(summary);
      setCompleted(true);
    } catch (submitError) {
      console.error(submitError);
      setError('The bulk upload could not be completed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="advanced-upload-page">
      <div className="advanced-upload-header">
        <button type="button" className="advanced-upload-back" onClick={() => navigate(-1)} disabled={uploading}>
          ← Back
        </button>
        <div>
          <p className="advanced-upload-eyebrow">Bulk upload</p>
          <h1>Advanced upload</h1>
        </div>
      </div>

      <form className="advanced-upload-form" onSubmit={handleSubmit}>
        <section className="advanced-upload-section">
          <div className="advanced-upload-section-heading">
            <h2>1. Choose photos</h2>
            {files.length > 0 && <span>{files.length} selected · {(totalSize / 1024 / 1024).toFixed(1)} MB</span>}
          </div>

          <label className="advanced-upload-dropzone">
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              onChange={(event) => setFiles(Array.from(event.target.files || []))}
            />
            <strong>{files.length ? 'Choose different photos' : 'Choose photos'}</strong>
            <span>Select multiple JPG, PNG, HEIC, or other image files</span>
          </label>

          {files.length > 0 && (
            <ul className="advanced-upload-file-list">
              {files.map((file) => (
                <li key={`${file.name}-${file.lastModified}-${file.size}`}>
                  <span>{file.name}</span>
                  <span className={fileStatus[file.name] === 'Failed' ? 'failed' : ''}>
                    {fileStatus[file.name] || `${(file.size / 1024 / 1024).toFixed(1)} MB`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="advanced-upload-section">
          <h2>2. Apply keywords to every photo</h2>
          <div className="advanced-upload-inline">
            <input
              type="text"
              value={keywordText}
              onChange={(event) => setKeywordText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addKeywords();
                }
              }}
              placeholder="food, dinner, holiday"
              disabled={uploading}
            />
            <button type="button" className="photo-button" onClick={addKeywords} disabled={uploading || !keywordText.trim()}>
              Add
            </button>
          </div>
          {keywords.length > 0 && (
            <div className="advanced-upload-chips">
              {keywords.map((keyword) => (
                <button type="button" key={keyword} onClick={() => removeKeyword(keyword)} disabled={uploading}>
                  {keyword} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="advanced-upload-section">
          <h2>3. Add to collections</h2>

          <div className="advanced-upload-subsection">
            <h3>Existing collections</h3>
            {collections.length === 0 ? (
              <p className="advanced-upload-muted">No collections found.</p>
            ) : (
              <div className="advanced-upload-collection-list">
                {collections.map((collection) => {
                  const id = getCollectionId(collection);
                  const title = getCollectionTitle(collection);
                  if (id === null) return null;

                  const isSelected = selectedCollectionIds.includes(String(id));

                  return (
                    <label key={id} className={`advanced-upload-collection ${isSelected ? 'selected' : ''}`}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCollection(id)}
                        disabled={uploading}
                      />
                      <span className="advanced-upload-collection-title">{title}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="advanced-upload-subsection">
            <h3>New collections</h3>
            <div className="advanced-upload-new-collections">
              <div className="advanced-upload-inline">
                <input
                  type="text"
                  value={newCollectionText}
                  onChange={(event) => setNewCollectionText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventEvent?.();
                      event.preventDefault();
                      addNewCollections();
                    }
                  }}
                  placeholder="Vacation, Family, Events"
                  disabled={uploading}
                />
                <button type="button" className="photo-button" onClick={addNewCollections} disabled={uploading || !newCollectionText.trim()}>
                  Add
                </button>
              </div>
              {newCollections.length > 0 && (
                <div className="advanced-upload-chips">
                  {newCollections.map((title) => (
                    <button type="button" key={title} onClick={() => removeNewCollection(title)} disabled={uploading}>
                      {title} <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="advanced-upload-actions">
          <button type="submit" className="photo-button primary" disabled={uploading}>
            {uploading ? 'Uploading...' : 'Start upload'}
          </button>
        </section>

        {message && (
          <div className="advanced-upload-message">
            <p>{message}</p>
          </div>
        )}

        {error && (
          <div className="advanced-upload-error">
            <p>{error}</p>
          </div>
        )}

        {completed && (
          <div className="advanced-upload-completed">
            <p>Your photos have been uploaded successfully!</p>
            <button type="button" onClick={() => navigate('/photos')} className="photo-button">
              View photos
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
