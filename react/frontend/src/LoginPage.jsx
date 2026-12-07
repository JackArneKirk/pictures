import LoginForm from "./LoginForm";
import React from "react";
import "./Photos.css";

const LoginPage = () => {
    return (
        <div className="photo-page-shell">
            <div className="photo-panel login-panel">
                <h1>Login</h1>
                <LoginForm />
            </div>
        </div>
    );
};

export default LoginPage;