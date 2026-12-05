# URL Shortener API

REST API для створення та керування короткими посиланнями. Проєкт реалізовано на Node.js, Express.js та PostgreSQL.

## Технології

- Node.js 24
- Express.js
- PostgreSQL 16
- Docker Compose
- pg-promise
- OpenAPI 3.0.3
- Swagger UI

## Запуск проєкту

1. Клонуйте репозиторій:

```bash
git clone https://github.com/kr-krisis/web_lab.6.git
cd web_lab.6
```

2. Створіть файл `.env` із параметрами підключення до PostgreSQL.

3. Запустіть проєкт:

```bash
docker compose up --build
```

Сервер буде доступний за адресою:

`http://localhost:8080`

## Документація API

Інтерактивна документація Swagger UI:

`http://localhost:8080/api-docs`

Специфікація OpenAPI зберігається у файлі `openapi.yaml`.

## Основні можливості

- Створення коротких посилань.
- Отримання списку всіх посилань.
- Отримання інформації про конкретне посилання.
- Оновлення оригінальної URL-адреси.
- Видалення коротких посилань.
- Перенаправлення на оригінальну адресу.
- Підрахунок кількості переходів.

## API endpoints

| Метод | Шлях | Призначення |
|---|---|---|
| POST | `/api/short-links` | Створення посилання |
| GET | `/api/short-links` | Отримання всіх посилань |
| GET | `/api/short-links/{code}` | Отримання одного посилання |
| PATCH | `/api/short-links/{code}` | Оновлення посилання |
| DELETE | `/api/short-links/{code}` | Видалення посилання |
| GET | `/s/{code}` | Перенаправлення |

## Тестування

Команди для перевірки API наведені у файлі `test.txt`. Тестування також можна виконувати через Swagger UI.