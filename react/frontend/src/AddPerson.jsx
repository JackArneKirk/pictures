import React, { useState, useEffect } from 'react';
import {Form, FormGroup, Input } from 'reactstrap';


function AddPerson({ onResults, resetPhotos, token, personID, index }) {

    async function addPerson(event) {
        event.preventDefault()
        const searchBar = document.getElementById("addperson"+index);
        const name = searchBar.value;
        console.log("token = ", token);
        console.log("SNEDING: ", "/api/photo/person/name?personID=" + personID + "&name=" + name);
        const response = await fetch("/api/photo/person/name?personID=" + personID + "&name=" + name, {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token.token },
        });

        if (response.ok && response.body !== null) {
            const jsonData = await response.json();
            const photoMetadata = jsonData.map(item => [item.id, item.filePath, item.thumbnailPath]);
            await onResults(photoMetadata);
            resetPhotos([]);
        }
    }


    return (
        <div className='add-person'>
            <Form onSubmit={(e) => addPerson(e)}>
                <FormGroup>
                    <Input type="text" name="add-person" id={"addperson"+index} placeholder="type name here" />
                </FormGroup>
            </Form>
        </div>
    );
};

export default AddPerson;