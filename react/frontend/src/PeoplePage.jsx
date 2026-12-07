import NamedPeople from './NamedPeople';
import UnnamedPeople from './UnnamedPeople';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom'

function PeoplePage() {

    const navigate = useNavigate();
    const token = sessionStorage.getItem("photo-app-token");
    console.log("token: ", token);


    return (
        <div className="people-page-container">
            <UnnamedPeople token={token}/>
            <NamedPeople token={token}/>
        </div>
    );
}

export default PeoplePage;