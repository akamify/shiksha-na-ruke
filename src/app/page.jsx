import Hero from '../components/sections/Hero';
import TrustBar from '../components/sections/TrustBar';
import Mission from '../components/sections/Mission';
import OurWork from '../components/sections/OurWork';
import Approach from '../components/sections/Approach';
import Support from '../components/sections/Support';
import GirlsEducation from '../components/sections/GirlsEducation';
import Impact from '../components/sections/Impact';
import Stories from '../components/sections/Stories';
import Gallery from '../components/sections/Gallery';
import Donate from '../components/sections/Donate';
import Transparency from '../components/sections/Transparency';
import About from '../components/sections/About';
import Faq from '../components/sections/Faq';
import Closing from '../components/sections/Closing';
import Announcement from '../components/Announcement';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function Home() {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <Announcement />
    <Header />
    <main id="main">
      <Hero />
      <TrustBar />
      <Mission />
      <OurWork />
      <Approach />
      <Support />
      <GirlsEducation />
      <Impact />
      <Stories />
      <Gallery />
      <Donate />
      <Transparency />
      <About />
      <Faq />
      <Closing />
    </main>
    <Footer />
    <nav className="campaign-dock" aria-label="Campaign shortcuts">
      <a href="#mission">Mission</a>
      <a href="#work">Our work</a>
      <a className="dock-give" href="#donation-card"><span aria-hidden="true">♥</span> Donate</a>
    </nav>
  </>;
}
