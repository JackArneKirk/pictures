import React, { useState, useEffect } from 'react';
import {Form, FormGroup, Input } from 'reactstrap';


function AddPerson({ onResults, resetPhotos, token, personID, index, text }) {

    async function addPerson(event) {
        event.preventDefault()
        const searchBar = document.getElementById("addperson"+index);
        const name = searchBar.value;
        console.log("token = ", token);
        console.log("SNEDING: ", "/api/photo/person/name?personID=" + personID + "&name=" + name);
        const response = await fetch("/api/photo/person/name?personID=" + personID + "&name=" + name, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token },
        });

        if (response.ok) {
            const jsonData = await response.json();
            const photoMetadata = Array.isArray(jsonData)
              ? jsonData.map(item => [item.id, item.filePath, item.thumbnailPath])
              : [];
            if (onResults && typeof onResults === 'function') {
                await onResults(photoMetadata);
            }
            if (resetPhotos && typeof resetPhotos === 'function') {
                resetPhotos([]);
            }
        }
    }


    return (
        <div className='add-person'>
            <Form onSubmit={(e) => addPerson(e)}>
                <FormGroup>
                    <Input type="text" name="add-person" id={"addperson"+index} placeholder={text} />
                </FormGroup>
            </Form>
        </div>
    );
};

export default AddPerson;