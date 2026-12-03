import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// Schriften liegen auf dem eigenen Server (keine Verbindung zu Google Fonts):
// Barlow Condensed fuer Ueberschriften, Barlow fuer Fliesstext.
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';


const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

