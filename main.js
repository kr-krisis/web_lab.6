import express from 'express';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import db from './database_url_shorter_web_lab_6.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

app.use(express.json());

// Завантаження специфікації OpenAPI з файлу
const openapiDocument = YAML.parse(
    readFileSync('./openapi.yaml', 'utf8')
);

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));

// Формування однакової відповіді з помилкою
function sendError(res, status, message) {
    return res.status(status).json({
        error: {
            status,
            message
        }
    });
}

// Перевірка формату короткого коду
function isValidCode(code) {
    return typeof code === 'string'
        && code.length >= 6
        && code.length <= 20
        && /^[A-Za-z0-9_-]+$/.test(code);
}

// Перевірка оригінальної адреси
function isValidUrl(value) {
    if (typeof value !== 'string' || !/^https?:\/\/.+/.test(value)) {
        return false;
    }

    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}

// Перетворення запису БД у формат відповіді OpenAPI
function formatShortLink(row) {
    return {
        code: row.code,
        shortUrl: `${BASE_URL}/s/${row.code}`,
        originalUrl: row.original_url,
        clickCount: row.click_count,
        createdAt: row.created_at.toISOString()
    };
}

// POST /api/short-links
// Створення короткого посилання
app.post('/api/short-links', async (req, res) => {
    try {
        const { originalUrl, alias } = req.body ?? {};

        if (!isValidUrl(originalUrl)) {
            return sendError(res, 400, 'Invalid originalUrl');
        }

        if (alias !== undefined && !isValidCode(alias)) {
            return sendError(res, 400, 'Invalid alias');
        }

        // Якщо alias заданий користувачем — використовуємо його.
        // Інакше генеруємо випадковий код і перевіряємо унікальність.
        const attempts = alias ? 1 : 5;

        for (let i = 0; i < attempts; i++) {
            const code = alias || randomBytes(6).toString('base64url');

            try {
                const row = await db.one(
                    `INSERT INTO short_links (code, original_url)
                     VALUES ($1, $2)
                     RETURNING code, original_url, click_count, created_at`,
                    [code, originalUrl]
                );

                return res.status(201).json(formatShortLink(row));
            } catch (error) {
                if (error.code === '23505') {
                    if (alias) {
                        return sendError(res, 409, 'Alias already exists');
                    }

                    // Якщо згенерований код зайнятий — генеруємо інший.
                    continue;
                }

                throw error;
            }
        }

        return sendError(res, 500, 'Could not generate a unique code');
    } catch (error) {
        console.error('Create short link error:', error);
        return sendError(res, 500, 'Internal server error');
    }
});

// GET /api/short-links
// Отримання всіх коротких посилань
app.get('/api/short-links', async (req, res) => {
    try {
        const rows = await db.any(
            `SELECT code, original_url, click_count, created_at
             FROM short_links
             ORDER BY id`
        );

        return res.status(200).json(rows.map(formatShortLink));
    } catch (error) {
        console.error('Get short links error:', error);
        return sendError(res, 500, 'Internal server error');
    }
});

// GET /api/short-links/:code
// Отримання одного короткого посилання
app.get('/api/short-links/:code', async (req, res) => {
    try {
        const { code } = req.params;

        if (!isValidCode(code)) {
            return sendError(res, 400, 'Invalid code format');
        }

        const row = await db.oneOrNone(
            `SELECT code, original_url, click_count, created_at
             FROM short_links
             WHERE code = $1`,
            [code]
        );

        if (!row) {
            return sendError(res, 404, 'Short link not found');
        }

        return res.status(200).json(formatShortLink(row));
    } catch (error) {
        console.error('Get short link error:', error);
        return sendError(res, 500, 'Internal server error');
    }
});

// PATCH /api/short-links/:code
// Зміна оригінальної адреси
app.patch('/api/short-links/:code', async (req, res) => {
    try {
        const { code } = req.params;
        const { originalUrl } = req.body ?? {};

        if (!isValidCode(code)) {
            return sendError(res, 400, 'Invalid code format');
        }

        if (!isValidUrl(originalUrl)) {
            return sendError(res, 400, 'Invalid originalUrl');
        }

        const row = await db.oneOrNone(
            `UPDATE short_links
             SET original_url = $1
             WHERE code = $2
             RETURNING code, original_url, click_count, created_at`,
            [originalUrl, code]
        );

        if (!row) {
            return sendError(res, 404, 'Short link not found');
        }

        return res.status(200).json(formatShortLink(row));
    } catch (error) {
        console.error('Update short link error:', error);
        return sendError(res, 500, 'Internal server error');
    }
});

// DELETE /api/short-links/:code
// Видалення короткого посилання
app.delete('/api/short-links/:code', async (req, res) => {
    try {
        const { code } = req.params;

        if (!isValidCode(code)) {
            return sendError(res, 400, 'Invalid code format');
        }

        const result = await db.result(
            'DELETE FROM short_links WHERE code = $1',
            [code]
        );

        if (result.rowCount === 0) {
            return sendError(res, 404, 'Short link not found');
        }

        return res.status(204).end();
    } catch (error) {
        console.error('Delete short link error:', error);
        return sendError(res, 500, 'Internal server error');
    }
});

// GET /s/:code
// Перенаправлення на оригінальну адресу
app.get('/s/:code', async (req, res) => {
    try {
        const { code } = req.params;

        if (!isValidCode(code)) {
            return sendError(res, 400, 'Invalid code format');
        }

        // Збільшуємо лічильник і отримуємо оригінальну адресу.
        const row = await db.oneOrNone(
            `UPDATE short_links
             SET click_count = click_count + 1
             WHERE code = $1
             RETURNING original_url`,
            [code]
        );

        if (!row) {
            return sendError(res, 404, 'Short link not found');
        }

        return res
            .status(302)
            .location(row.original_url)
            .end();
    } catch (error) {
        console.error('Redirect error:', error);
        return sendError(res, 500, 'Internal server error');
    }
});

// Обробка помилок Express, зокрема некоректного JSON
app.use((error, req, res, next) => {
    console.error('Request error:', error);

    if (error.type === 'entity.parse.failed') {
        return sendError(res, 400, 'Invalid JSON');
    }

    return sendError(res, 500, 'Internal server error');
});

// Запуск сервера
app.listen(PORT, async () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Swagger UI: ${BASE_URL}/api-docs`);

    try {
        const result = await db.one('SELECT NOW()');
        console.log('PostgreSQL connected successfully!');
        console.log('Database time:', result.now);
    } catch (error) {
        console.error('Database connection error:', error.message);
    }
});
