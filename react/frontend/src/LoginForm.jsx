import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, Container, Form, FormGroup, Input, Label } from 'reactstrap'


const LoginForm = () => {
    const initialFormState = {
        username: '',
        password: ''
    };

    const [user, setUser] = useState(initialFormState);
    const navigate = useNavigate();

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
                sessionStorage.setItem("photo-app-token", await response.text());
                navigate("/photos");
            } else {
                console.log("error");
            }
        } catch (error) {
            console.log("big error: ", error);
        }
        setUser(initialFormState);
    };

    return (<div>
        <Container>Enter deets</Container>
        <Form onSubmit={handleSubmit}>
            <FormGroup>
                <Label for="name">Username</Label>
                <Input type="text" name="username" id="username" onChange={handleChange}/>
            </FormGroup>
            <FormGroup>
                <Label for="password">Password</Label>
                <Input type="password" name="password" id="password" onChange={handleChange}/>
            </FormGroup>
            <FormGroup>
                <Button color="primary" type="submit">Log in</Button>{' '}
            </FormGroup>
        </Form>
    </div>);

};

export default LoginForm;