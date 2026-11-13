'use client';
import { useEffect, useRef, useState } from 'react';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef(null);
  const menuRef = useRef(null);
  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 15);
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    const desktop = window.matchMedia('(min-width: 901px)');
    const resize = event => { if (event.matches) setOpen(false); };
    desktop.addEventListener('change', resize);
    return () => { window.removeEventListener('scroll', scroll); desktop.removeEventListener('change', resize); };
  }, []);
  useEffect(() => {
    if (!open) return;
    const key = event => { if (event.key === 'Escape') { setOpen(false); menuRef.current?.focus(); } };
    const outside = event => { if (!headerRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', outside); };
  }, [open]);
  return (<header id="header" className={`header${scrolled ? " scrolled" : ""}`} ref={headerRef}>
    <div className="wrap nav">
      <a className="brand" href="#top" onClick={() => setOpen(false)} aria-label="ABGSS Shiksha Na Ruke home">
        <img src="/assets/abgss-logo.png" alt="ABGSS logo" width="49" height="49"/>
        <span className="brand-copy"><strong>शिक्षा ना रुके<span className="brand-mark">.</span></strong><small>AN ABGSS INITIATIVE</small></span>
      </a>
      <nav id="navLinks" className={`nav-links${open ? " open" : ""}`} onClick={() => setOpen(false)} aria-label="Main navigation">
        <a href="#mission">Our Mission</a><a href="#work">Our Work</a><a href="#impact">Impact</a><a href="#gallery">Gallery</a><a href="#transparency">Transparency</a>
      </nav>
      <div className="nav-actions"><a className="button button-dark nav-donate" onClick={() => setOpen(false)} href="#donation-card">Donate Now <span>↗</span></a><button className="menu-toggle" id="menuToggle" type="button" ref={menuRef} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(value => !value)} aria-controls="navLinks"><span></span><span></span><span></span></button></div>
    </div>
  </header>);
}
