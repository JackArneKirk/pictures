import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import './SidebarMenu.css';

const links = [
  { to: '/photos', label: 'Photos', icon: '📷' },
  { to: '/map', label: 'Map View', icon: '🗺️' },
  { to: '/people', label: 'People', icon: '👥' },
  { to: '/collections', label: 'Collections', icon: '🗂️' },
];

export default function SidebarMenu() {
  const [expanded, setExpanded] = useState(true);

  return (
    <nav className={`sidebar-menu ${expanded ? 'sidebar-open' : 'sidebar-closed'}`}>
      <div className="sidebar-top">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setExpanded((current) => !current)}
          aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
        >
          <span className="sidebar-toggle-icon">{expanded ? '⫶' : '☰'}</span>
          <span className="sidebar-toggle-text">{expanded ? 'Navigation' : 'Menu'}</span>
        </button>
      </div>

      <ul className="sidebar-links">
        {links.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'active' : ''}`
              }
              title={item.label}
            >
              <span className="sidebar-link-icon">{item.icon}</span>
              <span className="sidebar-link-text">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
