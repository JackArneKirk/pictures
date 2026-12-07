import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

function usePeople(token, isNamed) {
    const [people, setPeople] = useState([]);
    const [photos, setPhotos] = useState([]);
    const navigate = useNavigate();

    function navigateToLogin(status) {
        if (status === 401) {
            navigate("/login");
        }
    }

    useEffect(() => {
        async function fetchPeople() {
            const response = await fetch(
                isNamed
                    ? "/api/photo/person/named"
                    : "/api/photo/person/unnamed",
                {
                    headers: {
                        Authorization: 'Bearer ' + token
                    }
                }
            );

            if (response.ok) {
                const json = await response.json();

                // const mappedPeople = json.map(item => [
                //     item.personID,
                //     item.filePath,
                //     item.folderPath
                // ]);

                const mappedPeople = json.map(item => ({
                    id: item.personID,
                    filePath: item.filePath,
                    thumbnail: item.folderPath,
                    name: item.name ?? item.personName ?? item.fullName ?? item.displayName ?? item.person?.name ?? ''
                }));

                setPeople(mappedPeople);

                // prefer thumbnailPath when available; fall back to filePath
                setPhotos(json.map(item => [item.personID, item.thumbnailPath || item.filePath]));
            } else {
                navigateToLogin(response.status);
            }
        }

        if (token) {
            fetchPeople();
        } else {
            console.log("yummers and isNamed: ", isNamed);
            //navigateToLogin(401);
        }
    }, [token, isNamed, navigate]);

    return { people, photos };
}

export default usePeople;