import express from 'express';
import dotenv from 'dotenv';
import db from './database_url_shorter_web_lab_6.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

app.get('/', (req, res) => {
    res.send('URL Shortener API is running!');
});

app.listen(PORT, async () => {
    console.log(`Server is running on port ${PORT}`);

    try {
        const result = await db.one('SELECT NOW()');
        console.log('PostgreSQL connected successfully!');
        console.log('Database time:', result.now);
    } catch (error) {
        console.error('Database connection error:', error.message);
    }
});