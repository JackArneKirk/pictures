import {Form, FormGroup, Input } from 'reactstrap';


function KeywordCreate({ photoID, token }) {

    async function handleCreate(event) {
        event.preventDefault();
        const searchBar = document.getElementById("create-keyword");
        const newKeywords = searchBar.value.split(",");
        console.log("photoID:", photoID);
        const response = await fetch("/api/photo/tags", {
            method: 'POST',
            headers: {  Authorization: 'Bearer ' + token,
                        'Content-Type': 'application/json'
                    },
            body: JSON.stringify([{"tagNames": newKeywords, "photoID": photoID}])
        });

        if (response.ok) {
            console.log("successfully added tag");
            searchBar.value = null;       
        }else{
            console.log("error: ", response.status);
        }
    }


    return (
        <div onClick={(e) => e.stopPropagation()} className='createKeywordForm'>
            <Form onSubmit={(e) => handleCreate(e)} className="keyword-form">
                <FormGroup className="mb-0">
                    <Input type="text" name="create-keyword" id="create-keyword" placeholder="add keywords" />
                </FormGroup>
                <button type="submit" className="photo-button">Add</button>
            </Form>
        </div>
    );
};

export default KeywordCreate;