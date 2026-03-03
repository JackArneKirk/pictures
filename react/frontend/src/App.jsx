import logo from './logo.svg';
import './App.css';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import PublicKey from './PublicKey';
import LoginPage from './LoginPage';
import React from 'react';
import PhotoPage from './PhotoPage';
import MapPage from './MapPage';
import PeoplePage from './PeoplePage';

function Home() {
  return (
    <div className="App">
      <header className="App-header">
        <img src={logo} className="App-logo" alt="logo" />
        <p>
          Edit <code>src/App.js</code> and save to reload.
        </p>
        <p>Updates working nicely</p>
        <a
          className="App-link"
          href="https://reactjs.org"
          target="_blank"
          rel="noopener noreferrer"
        >
          Learn React
        </a>
      </header>
      <PublicKey />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>


      {/* Routes */}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/photos" element={<PhotoPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/people" element={<PeoplePage />} />
      </Routes>
    </BrowserRouter>

  );
}

export default App;
