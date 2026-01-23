import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { suppressResizeObserverErrors } from './utils/resize-observer-fix';
import './utils/test-supabase-connection';

// Suppress benign ResizeObserver warnings common with Radix UI components
suppressResizeObserverErrors();

const container = document.getElementById('root');

if (!container) {
  throw new Error('Failed to find the root element');
}

const root = createRoot(container);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);