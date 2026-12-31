import { createRoot } from 'react-dom/client';
import { ViewerApp } from './ViewerApp';
import '../index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {
      // Ignore registration failures in restricted contexts
    });
  });
}

createRoot(document.getElementById('root')!).render(<ViewerApp />);
