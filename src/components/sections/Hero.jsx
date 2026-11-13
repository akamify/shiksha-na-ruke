export default function Hero() {
  return (<section className="hero" id="top">
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <div className="eyebrow eyebrow-green"><span className="small-star">✳</span> EDUCATION THAT OPENS DOORS</div>
          <h1>शिक्षा ना रुके,<br/><em>सपने ना थमें<span className="period">.</span></em></h1>
          <p className="hero-subtitle">हर बच्चे को पढ़ने, सीखने और आगे बढ़ने का अवसर मिले।</p>
          <p className="hero-description">आर्थिक कठिनाइयाँ या संसाधनों की कमी किसी बच्चे के सपनों की सीमा नहीं बननी चाहिए। आइए, शिक्षा को जारी रखने के इस प्रयास में साथ दें।</p>
          <div className="hero-buttons"><a className="button button-green button-large" href="#donation-card">Donate Now <span>↗</span></a><a className="button button-outline button-large" href="#mission">Explore Our Mission <span>↓</span></a></div>
          <div className="hero-proof"><div className="proof-icon">✦</div><div><strong>Rooted in community, since 1985</strong><span>ABGSS · Bahraich, Uttar Pradesh</span></div></div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-wrap"><img src="/assets/school-outreach.jpg" alt="Schoolgirls listening to an educator during a school outreach activity" fetchPriority="high"/><span className="photo-label"><span className="live-dot"></span> FROM THE FIELD · REAL PHOTOGRAPH</span></div>
          <div className="hero-stamp" aria-hidden="true"><span className="stamp-top">ONE CHILD</span><span className="stamp-icon">✳</span><span className="stamp-bottom">MANY POSSIBILITIES</span></div>
          <div className="hero-caption"><span className="caption-line"></span><span>Every child deserves a chance to learn.</span></div>
        </div>
      </div>
      <div className="hero-bottom-line"></div>
    </section>);
}
