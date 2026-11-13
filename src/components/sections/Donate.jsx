import DonationForm from '../DonationForm';

export default function Donate() {
  return (<section className="section donate-section" id="donate"><div className="wrap donation-layout">
      <div className="donate-copy"><span className="section-tag light"><span>09</span> CONTRIBUTE TO THE CAUSE</span><h2>किसी बच्चे की<br/>पढ़ाई में <em>साथ दें.</em></h2><p>आपका सहयोग “शिक्षा ना रुके” अभियान के तहत स्वीकृत शैक्षणिक कार्यक्रमों के लिए आवश्यक संसाधन जुटाने में मदद कर सकता है।</p><div className="donate-list"><p><span>✓</span> Transparent campaign purpose</p><p><span>✓</span> Real organizational background</p><p><span>✓</span> Activity reports for review</p></div><div className="donate-quote">“शिक्षा एक अवसर है जो हर बच्चे तक पहुँचना चाहिए।”</div></div>
      <DonationForm /></div></section>);
}
