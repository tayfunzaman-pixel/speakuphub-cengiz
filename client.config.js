// CENGİZ SpeakUpHub — client configuration.
// A simplified fork of the SpeakUpHub module of ComplyHub II (Compliance House).
// Holding model: one central holding compliance team receives and handles every report;
// the group company is a field on the report.

export default {
  clientId: 'cengiz-holding',
  clientName: 'Cengiz Holding A.Ş.',
  landingTitle: 'CENGİZ HOLDİNG',
  defaultLanguage: 'tr',         // 'tr' | 'en'
  defaultTheme: 'light',         // 'light' | 'dark'
  demoMode: true,                // DEMO banner, one-click demo sign-in, fictional demo cases. Set false before client use.

  // Sectors: the report form groups the company buttons by these, in this order (labels: i18n su.sec.<id>).
  sectors: ['holding', 'energy', 'construction', 'mining'],

  // Group companies shown on the report form (holding compliance sees every company).
  companies: [
    { id: 'holding', sector: 'holding', name: 'Cengiz Holding A.Ş.' },
    { id: 'enerji', sector: 'energy', name: 'Cengiz Enerji Sanayii ve Ticaret A.Ş.' },
    { id: 'cenal', sector: 'energy', name: 'Cenal Elektrik Üretim A.Ş.' },
    { id: 'toptan', sector: 'energy', name: 'Cengiz Elektrik Toptan Satış A.Ş.' },
    { id: 'insaat', sector: 'construction', name: 'Cengiz İnşaat Sanayi ve Ticaret A.Ş.' },
    { id: 'etibakir', sector: 'mining', name: 'Eti Bakır A.Ş.' },
    { id: 'etialuminyum', sector: 'mining', name: 'Eti Alüminyum A.Ş.' },
    { id: 'truva', sector: 'mining', name: 'Truva Bakır Maden İşletmeleri A.Ş.' },
    { id: 'anagold', sector: 'mining', name: 'Anagold Madencilik Sanayi ve Ticaret A.Ş.' },
    { id: 'cayeli', sector: 'mining', name: 'Çayeli Bakır İşletmeleri A.Ş.' },
  ],

  // ComplAInce Assistant: not part of this version. The seam is kept so it can be added later
  // if the client asks (see README → "Adding the assistant later").
  ai: { enabled: false },
};
