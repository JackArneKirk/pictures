import {Form, FormGroup, Input } from 'reactstrap';


function Search({ onResults, resetPhotos, token }) {

    async function handleSearch(event) {
        event.preventDefault()
        const searchBar = document.getElementById("search");
        const searchWords = searchBar.value;
        const response = await fetch("/api/photo/photos?keywords=" + searchWords, {
            method: 'GET',
            headers: { Authorization: 'Bearer ' + token },
        });

        if (response.ok && response.body !== null) {
            const jsonData = await response.json();
            const photoMetadata = jsonData.map(item => [item.id, item.filePath, item.thumbnailPath]);
            await onResults(photoMetadata);
            resetPhotos([]);
        }
    }


    return (
        <div className='searchBar'>
            <Form onSubmit={(e) => handleSearch(e)} className="d-flex align-items-center gap-2">
                <FormGroup className="flex-grow-1 mb-0">
                    <Input type="text" name="search" id="search" placeholder="type keywords here" />
                </FormGroup>
                <button type="submit" className="photo-button">Search</button>
            </Form>
        </div>
    );
};

export default Search;