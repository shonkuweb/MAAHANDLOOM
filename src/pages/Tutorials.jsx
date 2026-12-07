import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { extractYouTubeEmbedUrl } from '../utils/catalog';

const Tutorials = () => {
    const { t } = useLanguage();
    const [tutorials, setTutorials] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch('/api/tutorials')
            .then(r => r.json())
            .then(data => setTutorials(Array.isArray(data) ? data : []))
            .catch(() => setTutorials([]))
            .finally(() => setLoading(false));
    }, []);

    return (
        <main style={{ padding: 0, minHeight: 'calc(100dvh - 64px)', background: 'var(--brand-cream)', maxWidth: 'none' }}>
            <div style={{
                background: 'linear-gradient(155deg, var(--brand-crimson-deep) 0%, var(--brand-crimson) 62%, #9B1B1D 100%)',
                borderBottom: '3px solid var(--brand-gold)',
                padding: '2.5rem 1.5rem 2rem',
                textAlign: 'center',
                color: 'var(--brand-cream)'
            }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.3rem' }}>🎬</div>
                <h1 style={{
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 900,
                    fontSize: '1.5rem',
                    letterSpacing: '2px',
                    margin: '0 0 0.4rem',
                    textTransform: 'uppercase'
                }}>{t('tutorials')}</h1>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem', margin: 0 }}>
                    Step-by-step video guides for browsing, ordering, and tracking
                </p>
            </div>

            <div style={{ padding: '1.5rem', maxWidth: '800px', margin: '0 auto' }}>
                {loading ? (
                    <p style={{ textAlign: 'center', color: '#666' }}>Loading video tutorials...</p>
                ) : tutorials.length === 0 ? (
                    <div style={{
                        background: 'white',
                        borderRadius: '16px',
                        padding: '2.5rem 1.5rem',
                        textAlign: 'center',
                        border: '1px solid #EAE3DA'
                    }}>
                        <p style={{ fontWeight: 700, color: 'var(--brand-crimson)', marginBottom: '0.5rem' }}>
                            No video tutorials added yet.
                        </p>
                        <p style={{ color: 'var(--brand-muted)', fontSize: '0.85rem', marginBottom: '1.2rem' }}>
                            Admins can publish YouTube tutorial chapters from Admin → Settings → Video Tutorials.
                        </p>
                        <Link to="/" style={{
                            display: 'inline-block',
                            padding: '0.7rem 1.4rem',
                            background: 'var(--brand-crimson)',
                            color: 'var(--brand-cream)',
                            borderRadius: '999px',
                            textDecoration: 'none',
                            fontWeight: 700,
                            fontSize: '0.85rem'
                        }}>Back to Store</Link>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {tutorials.map((tut, idx) => {
                            const embedUrl = extractYouTubeEmbedUrl(tut.youtube_url);
                            return (
                                <article key={tut.id} style={{
                                    background: 'white',
                                    borderRadius: '16px',
                                    padding: '1.25rem',
                                    boxShadow: '0 2px 12px rgba(44,27,16,0.06)',
                                    border: '1px solid rgba(44,27,16,0.08)'
                                }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.6rem', flexWrap: 'wrap' }}>
                                        <span style={{
                                            fontSize: '0.7rem',
                                            fontWeight: 800,
                                            textTransform: 'uppercase',
                                            letterSpacing: '1px',
                                            color: '#8B6F47',
                                            background: '#F5EFE6',
                                            padding: '0.25rem 0.65rem',
                                            borderRadius: '999px'
                                        }}>
                                            Chapter {idx + 1}
                                        </span>
                                        <a href={tut.youtube_url} target="_blank" rel="noopener noreferrer" style={{
                                            fontSize: '0.8rem',
                                            fontWeight: 700,
                                            color: '#DC2626',
                                            textDecoration: 'none'
                                        }}>
                                            Watch Tutorial on YouTube ↗
                                        </a>
                                    </div>
                                    <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--brand-ink)', margin: '0 0 0.4rem' }}>
                                        {tut.title}
                                    </h2>
                                    {tut.description && (
                                        <p style={{ color: 'var(--brand-muted)', fontSize: '0.88rem', lineHeight: 1.5, margin: '0 0 0.9rem' }}>
                                            {tut.description}
                                        </p>
                                    )}
                                    {embedUrl && (
                                        <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: '12px', background: '#000' }}>
                                            <iframe
                                                src={embedUrl}
                                                title={tut.title}
                                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                allowFullScreen
                                                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                                            />
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </main>
    );
};

export default Tutorials;
