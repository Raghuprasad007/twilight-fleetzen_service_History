import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

// This is needed for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8080;

// Middleware to parse JSON
app.use(express.json());

// --- YOUR API ROUTES GO HERE ---
app.get('/api/health', (req, res) => {
    res.json({ 
        message: 'Twilight-FleetZen API is running!',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development'
    });
});

app.get('/api/status', (req, res) => {
    res.json({ 
        status: 'operational',
        service: 'Twilight-FleetZen',
        version: '1.0.0'
    });
});
// --------------------------------

// Serve the static files from the Vite build directory
app.use(express.static(path.join(__dirname, 'dist')));

// All other GET requests not handled before will return the React app
// This is crucial for client-side routing (e.g., React Router)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 Twilight-FleetZen server is listening on port ${PORT}`);
    console.log(`📱 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🌐 Access your app at: http://localhost:${PORT}`);
});
