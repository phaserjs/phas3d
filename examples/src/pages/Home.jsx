import React from 'react';
import { Link } from 'react-router-dom';
import { GROUPS, EXAMPLES_BY_GROUP } from '../examples/registry.js';
import { GAME_TIERS, GAME_IDEAS_BY_TIER } from '../data/game-ideas.js';

export default function Home () {
    const Phaser = window.Phaser;
    return (
        <div className="home">
            <div className="intro">
                <h1>Phaser 3D Labs</h1>
                <p>
                    A growing set of focused scenes built on top of
                    {' '}<code>Phaser.WEBGL3D</code>{' '}— the minimal 3D pipeline
                    that ships alongside the classic 2D renderers.
                </p>
                <p>
                    Each example mounts its own <code>Phaser.Game</code>, so
                    you can read the scene class as a self-contained recipe.
                    Source lives in <code>src/examples/&lt;id&gt;.js</code>.
                </p>
                <p>
                    Engine version: <code>{Phaser ? Phaser.VERSION : 'not loaded'}</code>
                    {' '}· Renderer constant: <code>Phaser.WEBGL3D = {Phaser ? Phaser.WEBGL3D : '?'}</code>.
                </p>
            </div>

            {GROUPS.map((group) => (
                <section key={group.id}>
                    <h2>{group.label}</h2>
                    {group.blurb && <p style={{ color: '#8fb3ff', fontSize: 12, margin: '4px 0 0' }}>{group.blurb}</p>}
                    <div className="gallery">
                        {(EXAMPLES_BY_GROUP[group.id] || []).map((ex) => (
                            <Link key={ex.id} to={`/${ex.id}`} className="card">
                                <span className="name">{ex.title}</span>
                                {ex.desc && <span className="blurb">{ex.desc}</span>}
                                {ex.badge && <span className="tag">{ex.badge}</span>}
                            </Link>
                        ))}
                    </div>
                </section>
            ))}

            <div className="ideas-intro">
                <h2 className="ideas-h2">What can you actually build with this?</h2>
                <p>
                    A practical map of game genres that fit the current
                    <code> WEBGL3D </code> pipeline. The minimal-by-design
                    renderer favours stylised, compact 3D over photoreal AAA;
                    the genres below split into three honest tiers.
                </p>
            </div>

            {GAME_TIERS.map((tier) => (
                <section key={tier.id}>
                    <h2 className={'tier-' + tier.id}>{tier.label}</h2>
                    {tier.blurb && <p style={{ color: '#8fb3ff', fontSize: 12, margin: '4px 0 0' }}>{tier.blurb}</p>}
                    <div className="ideas-grid">
                        {(GAME_IDEAS_BY_TIER[tier.id] || []).map((idea) => (
                            <article key={idea.id} className={'idea-card idea-card--' + tier.id}>
                                <header>
                                    <h3>{idea.title}</h3>
                                    <p className="pitch">{idea.pitch}</p>
                                </header>

                                {idea.leans_on && (
                                    <div className="idea-section">
                                        <span className="idea-section-label">Leans on</span>
                                        <ul>
                                            {idea.leans_on.map((line, i) => <li key={i}>{line}</li>)}
                                        </ul>
                                    </div>
                                )}

                                {idea.examples && (
                                    <div className="idea-section">
                                        <span className="idea-section-label">Could ship</span>
                                        <ul>
                                            {idea.examples.map((line, i) => <li key={i}>{line}</li>)}
                                        </ul>
                                    </div>
                                )}

                                {idea.watch_out && (
                                    <div className="idea-section idea-section--warn">
                                        <span className="idea-section-label">Watch out</span>
                                        <ul>
                                            {idea.watch_out.map((line, i) => <li key={i}>{line}</li>)}
                                        </ul>
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                </section>
            ))}

            <div className="ideas-outro">
                <p>
                    The honest pitch: <em>Phaser does not compete with Unity
                    or Unreal here</em>. It opens a focused space — small,
                    stylised, web-first 3D games with the same Phaser ergonomics
                    you already use for 2D, plus standard glTF assets.
                </p>
            </div>
        </div>
    );
}
