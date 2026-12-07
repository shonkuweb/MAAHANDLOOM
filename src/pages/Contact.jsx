import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

const Contact = () => {
    const { t } = useLanguage();
    const [status, setStatus] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [focused, setFocused] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        const formData = new FormData(e.target);
        const payload = {
            name: formData.get('name'),
            email: formData.get('email'),
            phone: formData.get('phone') || '',
            message: formData.get('message')
        };

        try {
            const res = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                setStatus('success');
                e.target.reset();
                window.showToast?.('Message sent successfully!', 'success');
                setTimeout(() => setStatus(''), 4000);
            } else {
                const err = await res.json();
                window.showToast?.(err.error || 'Failed to send message', 'error');
            }
        } catch {
            window.showToast?.('Network error while sending message', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const inputStyle = (name) => ({
        width: '100%',
        padding: '0.85rem 1rem',
        border: `1.5px solid ${focused === name ? 'var(--brand-crimson)' : 'var(--brand-border)'}`,
        borderRadius: '12px',
        fontFamily: "var(--font-family)",
        fontSize: '0.9rem',
        fontWeight: 500,
        outline: 'none',
        background: focused === name ? 'var(--brand-surface)' : 'var(--brand-cream)',
        color: 'var(--brand-ink)',
        transition: 'all 0.2s ease',
        boxShadow: focused === name ? '0 0 0 3px rgba(126,17,19,0.1)' : 'none',
        boxSizing: 'border-box',
    });

    const labelStyle = {
        fontSize: '0.72rem',
        fontWeight: 700,
        color: 'var(--brand-crimson)',
        textTransform: 'uppercase',
        letterSpacing: '1px',
        marginBottom: '0.35rem',
        display: 'block',
    };

    return (
        <main style={{ padding: 0, minHeight: 'calc(100dvh - 64px)', background: 'var(--brand-cream)', maxWidth: 'none' }}>
            <div style={{
                background: 'linear-gradient(155deg, var(--brand-crimson-deep) 0%, var(--brand-crimson) 62%, #9B1B1D 100%)',
                borderBottom: '3px solid var(--brand-gold)',
                padding: '2.5rem 1.5rem 2rem',
                textAlign: 'center',
                position: 'relative',
                overflow: 'hidden',
            }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.3rem' }}>✉️</div>
                <h1 style={{
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 900, fontSize: '1.5rem',
                    letterSpacing: '2px', color: 'white', margin: '0 0 0.4rem',
                    textTransform: 'uppercase',
                }}>{t('contact')}</h1>
                <p style={{
                    color: 'rgba(255,255,255,0.65)', fontSize: '0.82rem',
                    fontWeight: 500, margin: 0,
                }}>We'd love to hear from you</p>
            </div>

            <div style={{ padding: '1.5rem', maxWidth: '500px', margin: '0 auto' }}>
                {/* Quick Contact Options (Phone, Email, Map Location - no WhatsApp) */}
                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
                    <a href="tel:+919800131516"
                        style={{
                            flex: 1, textDecoration: 'none',
                            background: 'white', borderRadius: '14px',
                            padding: '1rem 0.75rem', textAlign: 'center',
                            boxShadow: '0 2px 10px rgba(44,27,16,0.06)',
                            border: '1px solid rgba(44,27,16,0.06)',
                        }}
                    >
                        <div style={{ fontSize: '1.5rem', marginBottom: '0.3rem' }}>📞</div>
                        <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#3B82F6', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Call Us</p>
                        <p style={{ fontSize: '0.68rem', color: '#A89680', margin: 0 }}>+91 98001 31516</p>
                    </a>
                    <a href="mailto:indritafabrics@gmail.com"
                        style={{
                            flex: 1, textDecoration: 'none',
                            background: 'white', borderRadius: '14px',
                            padding: '1rem 0.75rem', textAlign: 'center',
                            boxShadow: '0 2px 10px rgba(44,27,16,0.06)',
                            border: '1px solid rgba(44,27,16,0.06)',
                        }}
                    >
                        <div style={{ fontSize: '1.5rem', marginBottom: '0.3rem' }}>✉️</div>
                        <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#EF4444', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Email</p>
                        <p style={{ fontSize: '0.68rem', color: '#A89680', margin: 0 }}>Write to us</p>
                    </a>
                    <a href="https://maps.google.com/?q=Gaighata,Baikara,Bongaon,North+24+Parganas,West+Bengal,743245"
                        target="_blank" rel="noopener noreferrer"
                        style={{
                            flex: 1, textDecoration: 'none',
                            background: 'white', borderRadius: '14px',
                            padding: '1rem 0.75rem', textAlign: 'center',
                            boxShadow: '0 2px 10px rgba(44,27,16,0.06)',
                            border: '1px solid rgba(44,27,16,0.06)',
                        }}
                    >
                        <div style={{ fontSize: '1.5rem', marginBottom: '0.3rem' }}>📍</div>
                        <p style={{ fontSize: '0.72rem', fontWeight: 800, color: '#10B981', margin: '0 0 0.1rem', textTransform: 'uppercase' }}>Location</p>
                        <p style={{ fontSize: '0.68rem', color: '#A89680', margin: 0 }}>Google Maps</p>
                    </a>
                </div>

                {/* Form Card */}
                <div style={{
                    background: 'white', borderRadius: '18px',
                    padding: '1.5rem',
                    boxShadow: '0 2px 12px rgba(44,27,16,0.06)',
                    border: '1px solid rgba(44,27,16,0.06)',
                }}>
                    <h3 style={{
                        fontSize: '0.75rem', color: '#A89680', margin: '0 0 1.2rem',
                        textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 700,
                    }}>Send us a message</h3>

                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                            <label style={labelStyle}>Full Name</label>
                            <input name="name" type="text" placeholder="Enter your name"
                                required style={inputStyle('name')}
                                onFocus={() => setFocused('name')} onBlur={() => setFocused('')}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Email Address</label>
                            <input name="email" type="email" placeholder="your@email.com"
                                required style={inputStyle('email')}
                                onFocus={() => setFocused('email')} onBlur={() => setFocused('')}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Phone Number</label>
                            <input name="phone" type="tel" placeholder="+91 XXXXX XXXXX"
                                style={inputStyle('phone')}
                                onFocus={() => setFocused('phone')} onBlur={() => setFocused('')}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Your Message</label>
                            <textarea name="message" placeholder="Tell us how we can help..."
                                rows="4" required
                                style={{ ...inputStyle('message'), resize: 'none' }}
                                onFocus={() => setFocused('message')} onBlur={() => setFocused('')}
                            />
                        </div>

                        <button type="submit" disabled={submitting} style={{
                            width: '100%',
                            background: status === 'success'
                                ? 'linear-gradient(135deg, #10B981, #059669)'
                                : 'linear-gradient(135deg, var(--brand-crimson-deep) 0%, var(--brand-crimson) 100%)',
                            color: 'var(--brand-cream)', border: 'none',
                            padding: '0.9rem', borderRadius: '12px',
                            fontFamily: "var(--font-family)",
                            fontWeight: 800, fontSize: '0.85rem',
                            letterSpacing: '1.5px', textTransform: 'uppercase',
                            cursor: submitting ? 'wait' : 'pointer', marginTop: '0.25rem',
                            boxShadow: '0 4px 15px rgba(126, 17, 19, 0.25)',
                        }}>
                            {status === 'success' ? '✓ Message Sent' : (submitting ? 'Sending...' : t('sendMessage'))}
                        </button>
                    </form>
                </div>
            </div>
        </main>
    );
};

export default Contact;
