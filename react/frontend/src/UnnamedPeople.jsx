import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom'
import AddPerson from './AddPerson';

function UnnamedPeople(token) {
    const [unnamedPeople, setUnnamedPeople] = useState([]);
    const [photos, setPhotos] = useState([]);
    const navigate = useNavigate();

    function navigateToLogin(status) {
        if (status === 401) {
            console.log("error");
            //navigate("/login");
        }
    }


    async function fetchPeople() {
        console.log("fetching with token: ", token.token);
        const response = await fetch("/api/photo/person/unnamed", {
            method: 'GET',
            headers: { Authorization: 'Bearer ' + token.token }
        });
        if (response.ok) {
            const json = await response.json();
            const people = json.map(item => [item.personID, item.filePath, item.folderPath]);
            console.log("metadata: ", people);
            setUnnamedPeople(people);
        } else {
            navigateToLogin(response.status);
        }
    }

    async function getPhoto(path) {
        const resp = await fetch("/api/photo/photos/file/" + path, {
            method: "GET",
            headers: { Authorization: 'Bearer ' + token.token }
        });
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        return url;
    };

    useEffect(() => {
        if (token != null) {
            fetchPeople();
        } else {
            console.log("not logged in (no token in session storage)...");
            navigate("/login");
        }

    }, [token]);

    useEffect(() => {
        const fetchAndProcessPhotos = async () => {
            const existingPhotoIdentifiers = new Set(unnamedPeople.map(item => item[0]));
            const newPhotosToProcess = []; // Temporary array to collect new items

            for (const person of unnamedPeople) {
                console.log("person: ", person);
                const thumbnail = person[2];
                const filePath = person[1];
                if (thumbnail != null && !existingPhotoIdentifiers.has(thumbnail)) {
                    try {
                        const url = await getPhoto(thumbnail);
                        newPhotosToProcess.push([thumbnail, url, filePath]);
                        existingPhotoIdentifiers.add(thumbnail);
                    } catch (error) {
                        console.error(`Error fetching or processing photo for ${thumbnail}:`, error);
                    }
                }
            }

            // 4. Batch update the state *once* using the functional update form
            console.log("new photos to process: ", newPhotosToProcess.length);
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

    }, [unnamedPeople, getPhoto]);

    return (
        <div className="unnamed-people-container">
            <table>
                <tbody>
                    <tr>
                        {(photos != null) ? photos.map((photo, index) => <td key={index}><img src={photo[1]} /><AddPerson token={token} personID={unnamedPeople[index][0]} index={index} /></td>) : <td key="gooose">Null photos</td>}
                    </tr>
                </tbody>
            </table>

        </div>
    );
}

export default UnnamedPeople;