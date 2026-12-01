# TaskTracker

[![CI](https://github.com/dmytro-fbl/TaskManager/actions/workflows/ci.yml/badge.svg)](https://github.com/dmytro-fbl/TaskManager/actions/workflows/ci.yml)

Повноцінний таск-трекер із обліком робочого часу за проєктами з рольовим доступом, кастомними статусами та ролями, деревовидними коментарями та історією їх редагувань.

## Основні можливості

- **Автентифікація та безпека:** JWT Access Token + ротація Refresh Token (SHA-256), хешування паролів `PBKDF2-SHA512`, одноразові invite-посилання для реєстрації, rate limiting та обмеження глибини GraphQL-запитів.
- **Дашборд та аналітика:** загальна статистика бюджету годин (`On Track` / `At Risk` / `Over Budget`), проєкти учасника, розбивка годин за ролями для менеджера, проєкти з доступом лише для читання (`Viewer`).
- **Управління проєктами:** створення та редагування проєктів, ліміт годин (`budgetCap`), дедлайни, архівування, запрошення учасників, кастомні проєктні ролі та статуси.
- **Завдання та трекінг часу:** створення/редагування/видалення завдань, пошук і фільтрація за статусом і пріоритетом, призначення кількох виконавців з оцінкою годин і роллю, облік витраченого часу через `worklogs`.
- **Обговорення:** деревовидні коментарі (`parentCommentId`), soft-delete з можливістю перегляду, історія версій редагування (`task_comment_versions`).
- **Адмін-панель:** керування користувачами (активація/блокування, зміна ролі), інвайтами (генерація/видалення) та архівом проєктів.

## Стек технологій

- **Backend:** .NET 8, HotChocolate GraphQL 16, Dapper, PostgreSQL, DbUp, JWT Bearer
- **Frontend:** React 19, TypeScript, Vite 8, Apollo Client 4, React Router 7, Tailwind CSS 4
- **Інфраструктура:** Docker Compose, Nginx, GitHub Actions CI

## Змінні середовища

| Змінна | Де використовується | Обов'язкова | Опис |
|---|---|---|---|
| `JWT_KEY` / `Jwt__Key` | Backend | Так | Секрет для підпису JWT (мінімум 32 байти) |
| `ConnectionStrings__DefaultConnection` | Backend | Так | Рядок підключення до PostgreSQL |
| `Cors__AllowedOrigins__0` | Backend | Ні | Дозволений origin фронтенду (у Docker: `http://localhost:5173`) |
| `Database__RunMigrationsOnStartup` | Backend | Ні | Автозапуск міграцій DbUp при старті (`true` за замовчуванням) |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | Docker / PostgreSQL | Ні | Назва БД і облікові дані для контейнера PostgreSQL (default: `task_tracker_db` / `postgres`) |
| `VITE_API_URL` | Frontend | Ні | URL GraphQL API (локально: `https://localhost:7190/graphql`, у Docker: `http://localhost:8080/graphql`) |

## Швидкий запуск через Docker

1. Скопіюйте `.env.example` у `.env` та задайте надійний `JWT_KEY` (мінімум 32 байти):
   ```bash
   cp .env.example .env
   ```
2. Запустіть усі сервіси:
   ```bash
   docker compose up --build
   ```
3. Після старту будуть доступні:
   - **Frontend:** http://localhost:5173
   - **GraphQL API:** http://localhost:8080/graphql
   - **Health Check:** http://localhost:8080/health

Міграції БД (`backend/TaskManager.API/Migrations`) застосовуються автоматично при старті API через `DbUp`.

4. Зупинка сервісів:
   ```bash
   docker compose down
   ```
   Щоб також видалити volume з даними PostgreSQL:
   ```bash
   docker compose down -v
   ```

### Дефолтний адміністратор

Під час першої міграції (`002_SeedDefaultAdmin.sql`) створюється початковий адміністратор:
- **Email:** `admin@tasktracker.com`
- Після першого входу змініть облікові дані або створіть нового адміністратора через адмін-панель.

## Локальний запуск (без Docker)

### 1. Вимоги
- .NET 8 SDK
- Node.js 22+
- PostgreSQL 15+

### 2. Backend
```bash
cd backend/TaskManager.API
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=task_tracker_db;Username=postgres;Password=YOUR_PASSWORD"
dotnet user-secrets set "Jwt:Key" "YOUR_RANDOM_SECRET_KEY_AT_LEAST_32_BYTES"
dotnet run
```
API запуститься на `https://localhost:7190/graphql` (з профілю `https` у `launchSettings.json`), а `DbUp` автоматично створить базу і застосує міграції.

### 3. Frontend
```bash
cd frontend/task-frontend-manual
cp .env.example .env
npm install
npm run dev
```
За замовчуванням фронтенд звертається до `https://localhost:7190/graphql` (налаштовується через `VITE_API_URL` у `.env`).

## Перевірка збірки

```bash
# Backend
dotnet build TaskManager.sln --configuration Release -p:TreatWarningsAsErrors=true

# Frontend
cd frontend/task-frontend-manual
npx tsc --noEmit
npm run build
```

## Структура репозиторію

```text
TaskManager/
├── backend/TaskManager.API/
│   ├── DTOs/                 # Моделі запитів та відповідей
│   ├── GraphQL/              # Queries, Mutations, DataLoaders, TypeExtensions
│   ├── Infrastructure/       # DapperConfig, DatabaseMigrator (DbUp)
│   ├── Migrations/           # Версіоновані SQL-міграції
│   ├── Models/               # Доменні сутності БД
│   ├── Repositories/         # Dapper-репозиторії
│   └── Services/             # AuthService, TokenService, AccessService, TaskCommentService
├── frontend/task-frontend-manual/
│   └── src/
│       ├── components/       # UI-кіт, Layout, Guards
│       ├── context/          # AuthContext
│       ├── graphql/          # Централізовані GraphQL queries & mutations
│       ├── pages/            # Lazy-loaded сторінки
│       └── utils/            # Форматування часу, обробка помилок
├── .github/workflows/ci.yml  # CI (build + typecheck)
└── docker-compose.yml        # PostgreSQL + API + Frontend
```
