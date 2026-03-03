import React, { use, useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom'
import reactDom from 'react-dom';
import './Photos.css';
import left from './chevron-left-icon.png';
import right from './chevron-right-icon.png';
import Search from './Search';
import KeywordCreate from './KeywordCreate';
import ImageWithTags from './ImageAndTags';

const PhotoPage = () => {

    const [photoData, setPhotoData] = useState([]);
    const [photos, setPhotos] = useState([]);
    const [modalActive, setModalActive] = useState(false);
    const [activeImage, setActiveImage] = useState(null);
    const [activeImageTags, setActiveImageTags] = useState(null);
    const [activeImageIndex, setActiveImageIndex] = useState(null);
    const [downloadedURLs, setDownloadedURLs] = useState([]);
    const [modalRoot, setModalRoot] = useState(null);
    const navigate = useNavigate();
    const token = sessionStorage.getItem("photo-app-token");


    function navigateToLogin(status) {
        if (status === 401) {
            navigate("/login");
        }
    }

    async function fetchPhotosList() {
        const response = await fetch("/api/photo/photos", {
            method: 'GET',
            headers: { Authorization: 'Bearer ' + token }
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

    }, [token]);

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
        setModalRoot(document.getElementById("modal-root"));
        console.log("photo: ", photos[index]);
        setActiveImage(await getPhoto(photos[index][2]));
        setActiveImageTags(await getPhotoTags(photoData[index][0]));
        setActiveImageIndex(index);
        setModalActive(true);
    }

    function handleModal() {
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

    return (
        <div>
            <h1>Photos page</h1>
            <Search onResults={setPhotoData} resetPhotos={setPhotos} token={token}/>
            <table>
                <tbody>
                    <tr>
                        {(photos != null) ? photos.map((photo, index) => <td key={photo[1]}><img src={photo[1]} onClick={() => showLargeImage(index)} /></td>) : <td key="gooose">Null photos</td>}
                    </tr>
                </tbody>
            </table>

            {modalActive && reactDom.createPortal(
                <div className='overlay' onClick={() => handleModal()}>
                    <div>
                        <img className='chevron' onClick={(event) => clickForwardBackward(event, false)} src={left} />
                    </div>
                    <div className='overlay-container'>
                        <ImageWithTags imageUrl={activeImage} tags={activeImageTags}/>
                        <KeywordCreate photoID={photoData[activeImageIndex][0]} token={token}/>
                    </div>
                    <div>
                        <img className='chevron' onClick={(event) => clickForwardBackward(event, true)} src={right} />
                    </div>
                </div>, modalRoot
            )}
        </div>

    );

};
//                        <img className='main-image' onClick={keepImageShowing} src={activeImage} />


export default PhotoPage;