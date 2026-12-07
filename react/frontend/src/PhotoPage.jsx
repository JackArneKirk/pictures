import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import reactDom from 'react-dom';
import './Photos.css';
import left from './chevron-left-icon.png';
import right from './chevron-right-icon.png';
import Search from './Search';
import KeywordCreate from './KeywordCreate';
import ImageWithTags from './ImageAndTags';
import Upload from './Upload';
import PhotoSharePanel from './PhotoSharePanel';
import PhotoKeywordPanel from './PhotoKeywordPanel';

const PhotoPage = ({ collectionId = null, personId = null }) => {

    const { personId: routePersonId } = useParams();
    const [searchParams] = useSearchParams();
    const selectedPersonId = personId ?? routePersonId ?? null;
    const personName = searchParams.get('name');

    const [photoData, setPhotoData] = useState([]);
    const [photos, setPhotos] = useState([]);
    const [modalActive, setModalActive] = useState(false);
    const [activeImage, setActiveImage] = useState(null);
    const [activeImageTags, setActiveImageTags] = useState(null);
    const [activeImageIndex, setActiveImageIndex] = useState(null);
    const [downloadedURLs, setDownloadedURLs] = useState([]);
    const [modalRoot, setModalRoot] = useState(null);
    const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 900);
    const [mobilePanel, setMobilePanel] = useState(null);
    const [collections, setCollections] = useState([]);
    const [collectionTitle, setCollectionTitle] = useState('Photos page');
    const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);
    const [collectionFormOpen, setCollectionFormOpen] = useState(false);
    const [newCollectionName, setNewCollectionName] = useState('');
    const [collectionStatus, setCollectionStatus] = useState('');
    const navigate = useNavigate();
    const token = sessionStorage.getItem("photo-app-token");
    const photoGridRef = useRef(null);

    useEffect(() => {
        const onResize = () => {
            setIsMobile(window.innerWidth <= 900);
        };

        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const gridEl = photoGridRef.current;
        if (!gridEl) return;

        const gap = 16; // matches CSS gap
        const minSize = 100; // minimum cell size before reducing columns
        const maxSize = 220; // maximum cell size to allow growth before adding a column

        function compute() {
            const width = gridEl.clientWidth;
            if (!width) return;

            const isCompactLayout = window.matchMedia('(max-width: 900px)').matches;
            const activeMinSize = isCompactLayout ? 78 : minSize;
            const activeMaxSize = isCompactLayout ? 140 : maxSize;

            let cols = Math.max(1, Math.floor((width + gap) / (activeMinSize + gap)));
            if (isCompactLayout) {
                cols = Math.min(cols, 3);
            }

            let size = (width - gap * (cols - 1)) / cols;

            if (size > activeMaxSize) {
                cols = isCompactLayout
                    ? Math.min(3, Math.max(1, Math.floor((width + gap) / (activeMaxSize + gap))))
                    : Math.max(1, Math.floor((width + gap) / (maxSize + gap)));
                size = (width - gap * (cols - 1)) / cols;
            }

            gridEl.style.setProperty('--cols', String(cols));
            gridEl.style.setProperty('--cell-size', `${Math.floor(size)}px`);
        }

        compute();
        const ro = new ResizeObserver(compute);
        ro.observe(gridEl);
        window.addEventListener('resize', compute);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', compute);
        };
    }, [photoGridRef, photos]);


    function navigateToLogin(status) {
        if (status === 401) {
            navigate("/login");
        }
    }

    async function fetchPhotosList() {
        const authHeaders = { Authorization: 'Bearer ' + token };

        if (selectedPersonId) {
            try {
                setCollectionTitle(personName || 'Person photos');
                setPhotos([]);

                const response = await fetch('/api/photo/photos', {
                    method: 'GET',
                    headers: authHeaders,
                });

                if (!response.ok) {
                    navigateToLogin(response.status);
                    return;
                }

                const json = await response.json();
                const allPhotos = Array.isArray(json) ? json : [];
                const filtered = [];

                for (const item of allPhotos) {
                    const photoId = item.id ?? item.photoID ?? item.photoId;
                    if (!photoId) continue;

                    const tagsResponse = await fetch(`/api/photo/tags?photoID=${encodeURIComponent(photoId)}`, {
                        method: 'GET',
                        headers: authHeaders,
                    });

                    if (!tagsResponse.ok) continue;

                    const tags = await tagsResponse.json();
                    if (!Array.isArray(tags)) continue;

                    const matchesPerson = tags.some((tag) => {
                        const tagPersonId = tag.tagID ?? tag.personID ?? tag.personId ?? tag.id;
                        if (tagPersonId != null && String(tagPersonId) === String(selectedPersonId)) {
                            return true;
                        }

                        return Boolean(personName && String(tag.name || '').toLowerCase() === String(personName).toLowerCase());
                    });

                    if (matchesPerson) filtered.push(item);
                }

                const photoMetadata = filtered.map(item => [
                    item.id ?? item.photoID ?? item.photoId,
                    item.filePath,
                    item.thumbnailPath || item.filePath,
                ]);
                setPhotoData(photoMetadata);
                return;
            } catch (error) {
                console.warn('Failed to load person photos', error);
                setPhotoData([]);
                return;
            }
        }

        if (collectionId) {
            try {
                const collectionResponse = await fetch('/api/collection', {
                    method: 'GET',
                    headers: authHeaders,
                });

                if (!collectionResponse.ok) {
                    navigateToLogin(collectionResponse.status);
                    return;
                }

                const collectionPayload = await collectionResponse.json();
                const collectionList = Array.isArray(collectionPayload)
                    ? collectionPayload
                    : Array.isArray(collectionPayload.collections)
                        ? collectionPayload.collections
                        : Array.isArray(collectionPayload.items)
                            ? collectionPayload.items
                            : [];

                const selectedCollection = collectionList.find((entry) => {
                    const matchId = entry.id ?? entry.collectionID ?? entry.collectionId ?? null;
                    return String(matchId) === String(collectionId);
                });

                if (selectedCollection) {
                    setCollectionTitle(selectedCollection.title ?? selectedCollection.name ?? 'Collection');
                }

                const selectedPhotoIds = new Set(
                    (selectedCollection?.photoIDs ?? selectedCollection?.photoIds ?? selectedCollection?.photos ?? [])
                        .map((entry) => {
                            if (!entry) {
                                return '';
                            }

                            if (typeof entry === 'object') {
                                return entry.id ?? entry.photoID ?? entry.photoId ?? entry.filePath ?? entry.path ?? '';
                            }

                            return entry;
                        })
                        .filter(Boolean)
                        .map((value) => String(value))
                );

                const response = await fetch('/api/photo/photos', {
                    method: 'GET',
                    headers: authHeaders,
                });

                if (!response.ok) {
                    navigateToLogin(response.status);
                    return;
                }

                const json = await response.json();
                const filtered = Array.isArray(json)
                    ? json.filter((item) => {
                        if (!selectedPhotoIds.size) {
                            return true;
                        }

                        return selectedPhotoIds.has(String(item.id ?? item.photoID ?? item.photoId));
                    })
                    : [];

                const photoMetadata = filtered.map(item => [item.id, item.filePath, item.thumbnailPath || item.filePath]);
                setPhotoData(photoMetadata);
                return;
            } catch (error) {
                console.warn('Failed to load collection photos', error);
                setPhotoData([]);
                return;
            }
        }

        const response = await fetch("/api/photo/photos", {
            method: 'GET',
            headers: authHeaders
        });
        if (response.ok) {
            const json = await response.json();
            const photoMetadata = json.map(item => [item.id, item.filePath, item.thumbnailPath]);
            console.log("metadata: ",photoMetadata);
            setPhotoData(photoMetadata);
        } else {
            navigateToLogin(response.status);
        }
    }

    async function getPhoto(path) {
        const resp = await fetch("/api/photo/photos/file/" + path, {
            method: "GET",
            headers: { Authorization: 'Bearer ' + token }
        });
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        return url;
    };

    async function getPhotoTags(id) {
        console.log("fetching tags for: ", id);
        const resp = await fetch("/api/photo/tags?photoID=" + id, {
            method: "GET",
            headers: { Authorization: 'Bearer ' + token }
        });

        const brrr = await resp.json();
        console.log("brr: ", brrr);
        return brrr;
    }

    useEffect(() => {
        if (token != null) {
            fetchPhotosList(photoData);
        } else {
            console.log("not logged in (no token in session storage)...");
            navigate("/login");
        }

    }, [token, collectionId, selectedPersonId, personName]);

    useEffect(() => {
        const fetchAndProcessPhotos = async () => {
            const existingPhotoIdentifiers = new Set(photos.map(item => item[0]));
            const newPhotosToProcess = []; // Temporary array to collect new items

            for (const photoItem of photoData) {
                console.log("photo: ", photoItem);
                const identifier = photoItem[2];
                const filePath = photoItem[1];
                if (identifier != null && !existingPhotoIdentifiers.has(identifier)) {
                    try {
                        const url = await getPhoto(identifier);
                        newPhotosToProcess.push([identifier, url, filePath]);
                        existingPhotoIdentifiers.add(identifier);
                    } catch (error) {
                        console.error(`Error fetching or processing photo for ${identifier}:`, error);
                    }
                }
            }

            // 4. Batch update the state *once* using the functional update form
            if (newPhotosToProcess.length > 0) {
                setPhotos(prevPhotos => {
                    const existingIdentifiers = new Set(prevPhotos.map(p => p[0]));
                    const uniqueNewPhotos = [];

                    for (const photoEntry of newPhotosToProcess) {
                        const [identifier, objectURL, filePath] = photoEntry;
                        if (!existingIdentifiers.has(identifier)) {
                            uniqueNewPhotos.push(photoEntry);
                            existingIdentifiers.add(identifier);
                        } else {
                            // If it's a duplicate, revoke its URL immediately to prevent memory leaks
                            URL.revokeObjectURL(objectURL);
                        }
                    }
                    if (uniqueNewPhotos.length > 0) {
                        return [...prevPhotos, ...uniqueNewPhotos];
                    }
                    return prevPhotos;
                });

            }
        };

        fetchAndProcessPhotos();

    }, [photoData, getPhoto]); // Dependencies: re-run if metadata list or getPhoto (due to token) changes

    async function showLargeImage(index) {
        console.log("showing focuesd image...");
        setModalRoot(document.getElementById("modal-root"));
        console.log("photo: ", photos[index]);
        setActiveImage(await getPhoto(photos[index][2]));
        setActiveImageTags(await getPhotoTags(photoData[index][0]));
        setActiveImageIndex(index);
        setModalActive(true);
    }

    function handleModal() {
        console.log("setting modalActive to:", !modalActive);
        setModalActive(!modalActive);
        URL.revokeObjectURL(activeImage);
    }

    function keepImageShowing(event) {
        event.stopPropagation();
    }

    async function clickForwardBackward(event, moveForward) {
        event.stopPropagation();
        if ((moveForward && activeImageIndex < photos.length - 2) || (!moveForward && activeImageIndex > 0)) {
            const newIndex = moveForward ? activeImageIndex + 1 : activeImageIndex - 1;
            URL.revokeObjectURL(activeImage);
            setActiveImage(await getPhoto(photos[newIndex][2]));
            setActiveImageTags(await getPhotoTags(photoData[newIndex][0]));
            setActiveImageIndex(newIndex);
        }
    }

    function toggleMobilePanel(panelName) {
        setMobilePanel((current) => (current === panelName ? null : panelName));
    }

    const fetchCollections = async () => {
        try {
            const authToken = sessionStorage.getItem('photo-app-token');
            const response = await fetch('/api/collection', {
                headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
            });

            if (!response.ok) {
                setCollections([]);
                return;
            }

            const payload = await response.json();
            const items = Array.isArray(payload)
                ? payload
                : Array.isArray(payload.collections)
                    ? payload.collections
                    : Array.isArray(payload.items)
                        ? payload.items
                        : [];

            setCollections(items.map((collection) => ({
                id: collection.id ?? collection.collectionID ?? collection.collectionId ?? `${collection.title ?? 'collection'}-${Date.now()}`,
                title: collection.title ?? collection.name ?? 'Untitled collection',
                photoCount: Number(collection.photoCount ?? collection.photoIDs?.length ?? collection.photoIds?.length ?? collection.photos?.length ?? 0),
                isGenerated: Boolean(collection.generated || collection.isGenerated || collection.generatedByApp || collection.type === 'generated'),
            })));
        } catch (loadError) {
            setCollections([]);
        }
    };

    useEffect(() => {
        if (modalActive) {
            fetchCollections();
        }
    }, [modalActive]);

    const addPhotoToCollection = async (collectionId, collectionTitle) => {
        const photoId = photoData[activeImageIndex]?.[0];
        if (!photoId || !collectionId) {
            return;
        }

        setCollectionStatus(`Added to ${collectionTitle}`);
        setCollections((current) => current.map((collection) => collection.id === collectionId
            ? { ...collection, photoCount: Number(collection.photoCount || 0) + 1 }
            : collection));
        setCollectionMenuOpen(false);
        setCollectionFormOpen(false);

        try {
            const authToken = sessionStorage.getItem('photo-app-token');
            const params = new URLSearchParams({ title: collectionTitle, photoIDs: String(photoId) });
            await fetch(`/api/collection/create?${params.toString()}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                },
                body: JSON.stringify({ title: collectionTitle, photoIDs: [String(photoId)] }),
            });
        } catch (sendError) {
            console.warn('Could not persist photo to collection', sendError);
        }
    };

    const createPhotoCollection = async () => {
        const title = newCollectionName.trim();
        const photoId = photoData[activeImageIndex]?.[0];
        if (!title || !photoId) {
            return;
        }

        const authToken = sessionStorage.getItem('photo-app-token');
        const params = new URLSearchParams({ title, photoIDs: String(photoId) });

        try {
            const response = await fetch(`/api/collection/create?${params.toString()}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                },
                body: JSON.stringify({ title, photoIDs: [String(photoId)] }),
            });

            if (response.ok) {
                const created = await response.json().catch(() => ({ title }));
                const nextCollection = {
                    id: created.id ?? created.collectionID ?? created.collectionId ?? `local-${Date.now()}`,
                    title: created.title ?? created.name ?? title,
                    photoCount: Number(created.photoCount ?? 1),
                    isGenerated: false,
                };

                setCollections((current) => [nextCollection, ...current]);
                setCollectionStatus(`Created “${title}” and added this photo.`);
            } else {
                setCollections((current) => [{ id: `local-${Date.now()}`, title, photoCount: 1, isGenerated: false }, ...current]);
                setCollectionStatus(`Created “${title}” and added this photo.`);
            }
        } catch (createError) {
            setCollections((current) => [{ id: `local-${Date.now()}`, title, photoCount: 1, isGenerated: false }, ...current]);
            setCollectionStatus(`Created “${title}” and added this photo.`);
        }

        setCollectionFormOpen(false);
        setCollectionMenuOpen(false);
        setNewCollectionName('');
    };

    return (
        <div className="photo-page-shell">
            <div className="photo-panel">
                <h1>{selectedPersonId ? collectionTitle : collectionId ? collectionTitle : 'Photos page'}</h1>
                <div className="photo-toolbar">
                    <div className="photo-toolbar-left">
                        <Search onResults={setPhotoData} resetPhotos={setPhotos} token={token}/>
                    </div>
                    <div className="photo-toolbar-right">
                        {collectionId && (
                            <button
                                type='button'
                                className='photo-toolbar-action'
                                onClick={() => {
                                    if (activeImageIndex == null) {
                                        setCollectionStatus('Select a photo to add to another collection.');
                                        return;
                                    }

                                    setCollectionMenuOpen(true);
                                }}
                            >
                                Add to collection
                            </button>
                        )}
                        <Upload token={token}/>
                    </div>
                </div>
                <div ref={photoGridRef} className="photo-grid">
                    {(photos != null) ? photos.map((photo, index) => (
                        <div key={photo[1]} className="photo-card" onClick={() => showLargeImage(index)}>
                            <img src={photo[1]} alt="" />
                        </div>
                    )) : <div key="gooose">Null photos</div>}
                </div>
            </div>

            {modalActive && reactDom.createPortal(
                <div className='overlay' onClick={() => handleModal()}>
                    {!isMobile && (
                        <div>
                            <img className='chevron' onClick={(event) => clickForwardBackward(event, false)} src={left} />
                        </div>
                    )}
                    <div className={isMobile ? 'overlay-container mobile-overlay-container' : 'overlay-container'}>
                        {isMobile ? (
                            <>
                                <button
                                    type='button'
                                    className='mobile-close-button'
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        handleModal();
                                    }}
                                    aria-label='Close photo'
                                >
                                    ×
                                </button>
                                <div className='mobile-meta-bar' onClick={(event) => event.stopPropagation()}>
                                    <button
                                        type='button'
                                        className={mobilePanel === 'share' ? 'mobile-panel-toggle active' : 'mobile-panel-toggle'}
                                        onClick={() => toggleMobilePanel('share')}
                                        aria-pressed={mobilePanel === 'share'}
                                    >
                                        Share
                                    </button>
                                    <button
                                        type='button'
                                        className={mobilePanel === 'collections' ? 'mobile-panel-toggle active' : 'mobile-panel-toggle'}
                                        onClick={() => toggleMobilePanel('collections')}
                                        aria-pressed={mobilePanel === 'collections'}
                                    >
                                        Collections
                                    </button>
                                    <button
                                        type='button'
                                        className={mobilePanel === 'keywords' ? 'mobile-panel-toggle active' : 'mobile-panel-toggle'}
                                        onClick={() => toggleMobilePanel('keywords')}
                                        aria-pressed={mobilePanel === 'keywords'}
                                    >
                                        Keywords
                                    </button>
                                </div>
                                <div className='mobile-photo-content' onClick={(event) => event.stopPropagation()}>
                                    <ImageWithTags imageUrl={activeImage} tags={activeImageTags || []} mobile />
                                </div>
                                {mobilePanel && (
                                    <div className='mobile-panel-sheet' onClick={(event) => event.stopPropagation()}>
                                        {mobilePanel === 'share' ? (
                                            <PhotoSharePanel photoID={photoData[activeImageIndex]?.[0]} token={token} />
                                        ) : mobilePanel === 'collections' ? (
                                            <div className='photo-collection-panel'>
                                                <div className='photo-share-header'>
                                                    <h3>Add to collection</h3>
                                                </div>
                                                {collectionStatus && <div className='photo-share-status'>{collectionStatus}</div>}
                                                {collectionMenuOpen ? (
                                                    <div className='collection-picker-menu'>
                                                        {collections.length ? collections.map((collection) => (
                                                            <button
                                                                key={collection.id}
                                                                type='button'
                                                                className='collection-picker-item'
                                                                onClick={() => addPhotoToCollection(collection.id, collection.title)}
                                                            >
                                                                {collection.title}
                                                            </button>
                                                        )) : <div className='photo-share-empty'>No collections yet.</div>}
                                                        <button
                                                            type='button'
                                                            className='collection-picker-item new'
                                                            onClick={() => {
                                                                setCollectionFormOpen(true);
                                                                setCollectionMenuOpen(false);
                                                            }}
                                                        >
                                                            Create new collection…
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type='button'
                                                        className='photo-share-submit'
                                                        onClick={() => setCollectionMenuOpen(true)}
                                                    >
                                                        Add to collection
                                                    </button>
                                                )}
                                                {collectionFormOpen && (
                                                    <div className='collection-create-inline'>
                                                        <input
                                                            type='text'
                                                            value={newCollectionName}
                                                            onChange={(event) => setNewCollectionName(event.target.value)}
                                                            placeholder='Collection name'
                                                        />
                                                        <button type='button' className='photo-share-submit' onClick={createPhotoCollection}>
                                                            Create
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <PhotoKeywordPanel photoID={photoData[activeImageIndex]?.[0]} token={token} />
                                        )}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className='photo-share-layout'>
                                <div className='photo-sidebar'>
                                    <PhotoSharePanel photoID={photoData[activeImageIndex]?.[0]} token={token} />
                                    <div className='photo-collection-panel'>
                                        <div className='photo-share-header'>
                                            <h3>Add to collection</h3>
                                        </div>
                                        {collectionStatus && <div className='photo-share-status'>{collectionStatus}</div>}
                                        {collectionMenuOpen ? (
                                            <div className='collection-picker-menu'>
                                                {collections.length ? collections.map((collection) => (
                                                    <button
                                                        key={collection.id}
                                                        type='button'
                                                        className='collection-picker-item'
                                                        onClick={() => addPhotoToCollection(collection.id, collection.title)}
                                                    >
                                                        {collection.title}
                                                    </button>
                                                )) : <div className='photo-share-empty'>No collections yet.</div>}
                                                <button
                                                    type='button'
                                                    className='collection-picker-item new'
                                                    onClick={() => {
                                                        setCollectionFormOpen(true);
                                                        setCollectionMenuOpen(false);
                                                    }}
                                                >
                                                    Create new collection…
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type='button'
                                                className='photo-share-submit'
                                                onClick={() => setCollectionMenuOpen(true)}
                                            >
                                                Add to collection
                                            </button>
                                        )}
                                        {collectionFormOpen && (
                                            <div className='collection-create-inline'>
                                                <input
                                                    type='text'
                                                    value={newCollectionName}
                                                    onChange={(event) => setNewCollectionName(event.target.value)}
                                                    placeholder='Collection name'
                                                />
                                                <button type='button' className='photo-share-submit' onClick={createPhotoCollection}>
                                                    Create
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    <PhotoKeywordPanel photoID={photoData[activeImageIndex]?.[0]} token={token} />
                                </div>
                                <div className='overlay-image-column'>
                                    <ImageWithTags imageUrl={activeImage} tags={activeImageTags || []}/>
                                </div>
                            </div>
                        )}
                    </div>
                    {!isMobile && (
                        <div>
                            <img className='chevron' onClick={(event) => clickForwardBackward(event, true)} src={right} />
                        </div>
                    )}
                </div>, modalRoot
            )}
        </div>

    );

};
//                        <img className='main-image' onClick={keepImageShowing} src={activeImage} />


export default PhotoPage;