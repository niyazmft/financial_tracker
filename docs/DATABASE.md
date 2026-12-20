# Database Setup (NocoDB)

FinTrack stores data in NocoDB (a REST API over PostgreSQL) using the low-level adapter in `backend/services/nocodbService.js`. The automated setup script creates all tables, columns, and relationships; this page documents the schema and data utility scripts. For initial installation steps, see [CONFIGURATION.md](CONFIGURATION.md).

## Automatic Setup

1. Log in to NocoDB and create a new **Project/Base** (e.g., "FinTrack").
2. Get your **API Token** (My Settings → API Tokens) and **Base ID** (Project Settings).
3. Set `NOCODB_API_URL` (base URL, default `http://localhost:8080`), `NOCODB_API_TOKEN`, and `NOCODB_PROJECT_ID` in `.env`.
4. Run `pnpm run db:setup` from the repository root. If the script detects existing tables it aborts to prevent data loss; use `pnpm run db:setup -- --force` to override.
5. Copy the printed **Table IDs** into `.env`.

## Tables

### Core Tables

1. **`bank_statments` (Transactions)**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `date`: Date
    - `amount`: Number (Negative for expenses, positive for income)
    - `bank`: Text
    - `description`: Text
    - `ref_no`: Text (Reference number for bank transactions)
    - `categories_id`: Link to categories table
    - `is_deleted`: Boolean

2. **`categories`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `category_name`: Text
    - `type`: Text (`spending`, `earning`, or `saving`)
    - `is_deleted`: Boolean

   New accounts are automatically provisioned with 11 starter categories (`backend/config/defaultCategories.js`).

3. **`subscriptions`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `name`: Text
    - `amount`: Number
    - `currency`: Text (Default: `TRY`)
    - `billing_cycle`: Text (e.g., `monthly`, `weekly`, `bi-weekly`)
    - `status`: Text (e.g., `Active`, `Inactive`)
    - `start_date`: Date
    - `next_payment_date`: Date
    - `auto_renewal`: Boolean
    - `notes`: Long Text
    - `categories_id`: Link to categories table

4. **`items`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `item_name`: Text
    - `categories_id`: Link to categories table
    - `is_deleted`: Boolean

### Financial Planning & Management

1. **`saving_goals`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `goal_name`: Text
    - `target_amount`: Number
    - `priority`: Number (Integer)
    - `target_date`: Date
    - *(Note: `current_amount` is dynamically calculated by the application.)*

2. **`budget_manager`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `target_amount`: Number
    - `start_date`: Date
    - `end_date`: Date
    - `is_active`: Boolean
    - `categories_id`: Link to categories table

3. **`installments_per_record`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `installment_payment`: Number
    - `start_date`: Date
    - `paid`: Boolean
    - `items_id`: Link to items table
    - `categories_id`: Link to categories table
    - `is_deleted`: Boolean

4. **`tagging_rules`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `keyword`: Text
    - `type`: Text (e.g., `contains`)
    - `categories_id`: Link to categories table

5. **`user_settings`**
    - `Id`: Primary Key
    - `user_id`: Text (User's Firebase UID)
    - `name`: Text
    - `email`: Text (Email format)
    - `monthly_income_estimate`: Number
    - `currency`: Text (e.g., `TRY`)
    - `time_zone`: Text
    - `warning_threshold`: Number
    - `anomaly_detection_enabled`: Boolean
    - `anomaly_detection_sensitivity`: Number
    - `dismissed_warnings`: JSON
    - `onboarding_completed`: Boolean

## Data Utility Scripts

The scripts live in `backend/scripts/`:

- **Setup tables:** creates all tables, columns, and links in NocoDB.

  ```bash
  pnpm run db:setup
  # Override existing-table safeguard:
  pnpm run db:setup -- --force
  ```

- **Seed data:** populates the database with realistic dummy data for testing. `USER_ID` is optional; the script prompts if omitted, then asks for the number of months and confirmation.

  ```bash
  pnpm run db:seed -- <USER_ID>
  ```

- **Check data:** verifies the existence and integrity of a user's data.

  ```bash
  pnpm run db:check -- <USER_ID>
  ```

## Demo Data

Demo transactions can be seeded from the onboarding wizard (**Try sample data**) or via `POST /api/demo-data` (see [API.md](API.md)). They use the bank `Demo Bank` and reference prefix `DEMO-`. **Settings → Remove sample data** (or `DELETE /api/demo-data`) deletes only those demo records.

## Query Behaviour

- NocoDB caps a single `records` page at **1 000 rows**. The backend uses `nocodbService.getAllRecords()` (paginated) whenever a complete result set is required, instead of a single `getRecords(..., { limit: 10000 })` call.
- Hot read queries use NocoDB's `fields` parameter to fetch only required columns (for example `Id,date,amount,description,categories_id` for transactions), reducing payload size without changing the schema.
- NocoDB calls use a configurable timeout (`NOCODB_TIMEOUT_MS`) and GET requests retry once on timeout/network/5xx errors; mutations are not automatically retried.
