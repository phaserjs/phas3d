import React from 'react';
import { NavLink } from 'react-router-dom';
import { GROUPS, EXAMPLES_BY_GROUP } from '../examples/registry.js';

export default function Sidebar () {
    return (
        <aside className="sidebar">
            <h1>Phaser 3D Labs</h1>
            <p className="subtitle">
                Bite-size scenes that exercise the <code>Phaser.WEBGL3D</code>
                {' '}renderer feature by feature. Pick one to mount it.
            </p>
            <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
                <span style={{ padding: '6px 16px', display: 'block' }}>← Home</span>
            </NavLink>

            {GROUPS.map((group) => (
                <React.Fragment key={group.id}>
                    <h2>{group.label}</h2>
                    <nav>
                        {(EXAMPLES_BY_GROUP[group.id] || []).map((ex) => (
                            <NavLink
                                key={ex.id}
                                to={`/${ex.id}`}
                                className={({ isActive }) => isActive ? 'active' : ''}
                            >
                                {ex.title}
                                {ex.badge && <span className="badge">{ex.badge}</span>}
                            </NavLink>
                        ))}
                    </nav>
                </React.Fragment>
            ))}
        </aside>
    );
}
