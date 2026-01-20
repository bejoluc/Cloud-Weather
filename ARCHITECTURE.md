# Cloud Weather - Project Architecture

## Project Overview
Cloud Weather is a serverless web application that provides real-time weather information and forecasts. It demonstrates a modern "Cloud-Native" architecture using IBM Cloud services, designed to be scalable, maintenance-free, and cost-efficient (running entirely on Free/Lite tiers).

## Architecture Diagram

[Frontend (Static Web Hosting)] -> [IBM Cloud Functions (Backend API)]
                                            |
                                            +--> [Open-Meteo API (External Weather Data)]
                                            |
                                            +--> [IBM Cloudant (NoSQL Database)]
                                                   - Cache (Performance)
                                                   - History (storage)
                                            |
                                            +--> [IBM Log Analysis (Observability)]

## Technology Stack

### 1. Frontend: IBM Cloud Object Storage
- **Role**: Hosting static assets (HTML, CSS, JS).
- **Why?**: High durability, low cost, and serverless scaling. No web server maintenance (Apache/Nginx) required.

### 2. Backend: IBM Cloud Functions (Serverless)
- **Role**: API Gateway & Business Logic.
- **Why?**:
    - **Event-driven**: Costs only incur when code runs (milliseconds).
    - **Security**: Hides external API logic and database credentials from the client.
    - **Logic**: Implements caching strategy and data normalization.

### 3. Database: IBM Cloudant (NoSQL)
- **Role**: JSON Document Store.
- **Why?**:
    - **Schema-less**: Perfect for storing variable API responses (JSON).
    - **HTTP API**: Easy to access directly or via backend.
    - **Collections**:
        - `weather_cache`: Stores API responses with a TTL (Time-To-Live) to reduce external API calls and latency.
        - `weather_history`: Logs user searches for analytics.

### 4. Observability: IBM Cloud Log Analysis
- **Role**: Centralized logging.
- **Why?**: Provides visibility into application health, latency tracking, and error debugging without SSH-ing into servers.

## Key Features & patterns
- **Proxy Pattern**: The backend acts as a proxy to the public Open-Meteo API to control traffic and add caching.
- **Cache-Aside Pattern**: The application first checks the DB (Cache) before calling the external provider, significantly improving speed for repeated queries.
- **Statelessness**: The backend function is stateless, allowing it to scale to zero or thousands of concurrent requests instantly.
