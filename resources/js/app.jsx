// Entry: only mounts the app. Keep components out of this file so Vite's
// React Fast Refresh never re-executes it (which would call createRoot twice).
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../css/app.css';
import App from './AppRouter';

createRoot(document.getElementById('app')).render(<App />);
