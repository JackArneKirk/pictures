import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom'
import { Form, FormGroup, Input, Label } from 'reactstrap'
import { setAuthToken } from './util/auth';

const LoginForm = () => {
    const initialFormState = {
        username: '',
        password: ''
    };

    const [user, setUser] = useState(initialFormState);
    const navigate = useNavigate();
    const location = useLocation();

    const handleChange = (event) => {
        const { name, value } = event.target

        setUser({ ...user, [name]: value })
    }
 
    const handleSubmit = async (event) => {
        event.preventDefault();
        console.log("in event. Form: ", JSON.stringify(user));
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(user)
            });
            if (response.ok) {
                console.log("success!");
                const token = await response.text();
                setAuthToken(token);
                setUser(initialFormState);
                const { state } = location;
                navigate(state?.from || '/photos');
                return;
            }

            console.log("error");
            setUser(initialFormState);
        } catch (error) {
            console.log("big error: ", error);
            setUser(initialFormState);
        }
    };

    return (
        <div className="login-form">
            <Form onSubmit={handleSubmit}>
                <FormGroup>
                    <Label for="username">Username</Label>
                    <Input type="text" name="username" id="username" value={user.username} onChange={handleChange} />
                </FormGroup>
                <FormGroup>
                    <Label for="password">Password</Label>
                    <Input type="password" name="password" id="password" value={user.password} onChange={handleChange} />
                </FormGroup>
                <FormGroup className="mb-0">
                    <button type="submit" className="photo-button">Log in</button>
                </FormGroup>
            </Form>
        </div>
    );

};

export default LoginForm;