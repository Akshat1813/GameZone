# GameZone – Gaming Lounge Management Platform

GameZone is a full-stack gaming lounge management platform designed to simplify gaming session bookings, station management, food ordering, and administrative operations. It provides customers with a streamlined booking experience and administrators with tools to manage day-to-day lounge operations.

The platform also features **GameZone AI**, an AI-powered conversational assistant that helps users explore the platform and prepare gaming session bookings through natural-language interactions.

## Live Demo

**Live Application:** [GameZone](https://gamezone-seven-tau.vercel.app)

**GitHub Repository:** [Akshat1813/GameZone](https://github.com/Akshat1813/GameZone)

## Screenshots

### Home Page

![GameZone Home Page](Docs/Demo%20Screenshots/Home%20Page.png)

### Games Page

![Games Page](Docs/Demo%20Screenshots/Games%20Page.png)

### Stations Page

![Stations Page](Docs/Demo%20Screenshots/Stations%20Page.png)

### Food & Drinks

![Food and Drinks Page](Docs/Demo%20Screenshots/Food%20%26%20Drinks%20Page.png)

### My Bookings

![My Bookings Page](Docs/Demo%20Screenshots/My%20Bookings%20Page.png)

## GameZone AI Showcase

### AI Assistant – Screenshot 1

![GameZone AI 1](Docs/Demo%20Screenshots/GameZone%20AI%201.png)

### AI Assistant – Screenshot 2

![GameZone AI 2](Docs/Demo%20Screenshots/GameZone%20AI%202.png)

### AI Assistant – Screenshot 3

![GameZone AI 3](Docs/Demo%20Screenshots/GameZone%20AI%203.png)

### AI Assistant – Screenshot 4

![GameZone AI 4](Docs/Demo%20Screenshots/GameZone%20AI%204.png)

### AI Capabilities

- Natural-language interaction using Google's Gemini API.
- Function calling to interact with supported application features.
- Role-aware access to customer and administrative capabilities.
- Assistance with gaming session booking workflows.
- Booking preparation and confirmation through dedicated backend endpoints.
- Temporary, server-side conversation history for multi-turn interactions.

Conversation history is maintained in server memory rather than persisted in the database. Starting a new conversation or refreshing the page creates a fresh chat session. Booking drafts are managed separately from conversational history.

## Features

### Customer Features

- **User Authentication:** Secure registration and login.
- **Profile Management:** View and update account information.
- **Game Discovery:** Browse games and explore supported gaming platforms.
- **Station Discovery:** View available gaming stations and their supported games.
- **Session Booking:** Book gaming sessions based on station availability.
- **Booking Management:** View, reschedule, and cancel eligible bookings.
- **OTP-Based Session Management:** Use verification codes to start and end gaming sessions.
- **Food Ordering:** Browse the food menu, manage the cart, and place orders.
- **Order Tracking:** Track food order status and view order history.
- **Online Payments:** Integrated Cashfree payment workflow.

### Admin Features

- **Dashboard:** Monitor gaming lounge operations.
- **Game Management:** Create, update, and manage games.
- **Platform Management:** Maintain supported gaming platforms.
- **Station Management:** Manage station details, images, and availability.
- **Session Management:** Monitor bookings and update session statuses.
- **Customer Management:** View customer information.
- **Food Management:** Manage food categories, menu items, and stock.
- **Food Order Management:** Process and update customer orders.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, CSS |
| Build Tool | Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT |
| AI Integration | Google Gemini API |
| Payments | Cashfree |
| Email Services | Brevo |
| Image Storage | Cloudinary |
| Deployment | Vercel, Render |

## Project Structure

```text
GameZone/
├── client/
│   ├── public/
│   └── src/
│       ├── api/
│       ├── assets/
│       ├── components/
│       └── pages/
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   └── validators/
│
├── Docs/
│   └── screenshots/
│       ├── Home-Page.png
│       ├── Games-Page.png
│       ├── Stations-Page.png
│       ├── Food-Drinks-Page.png
│       ├── My-Bookings-Page.png
│       ├── GameZone-AI-1.png
│       ├── GameZone-AI-2.png
│       ├── GameZone-AI-3.png
│       └── GameZone-AI-4.png
│
└── README.md
```

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js
- npm
- MongoDB instance
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Akshat1813/GameZone.git
cd GameZone
```

### 2. Configure the Backend

Navigate to the server directory:

```bash
cd server
npm install
```

Create a `.env` file inside the `server` directory.

Configure the environment variables required by the backend:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret

GEMINI_API_KEY=your_gemini_api_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

CASHFREE_CLIENT_ID=your_cashfree_client_id
CASHFREE_CLIENT_SECRET=your_cashfree_client_secret

BREVO_API_KEY=your_brevo_api_key
EMAIL_USER=your_sender_email
```

Use valid credentials for the services you intend to enable. Payment configuration should match the environment in which the application is running.

Start the backend:

```bash
npm run dev
```

The backend runs on port `5000` by default.

### 3. Configure the Frontend

Open another terminal and navigate to the client directory:

```bash
cd client
npm install
```

Create a `.env` file inside the `client` directory:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Vite will provide the local development URL in the terminal.

## API Overview

The backend exposes REST API endpoints for the application's main features.

| Route | Purpose |
|---|---|
| `/api/auth` | Authentication |
| `/api/ai` | AI assistant and booking workflows |
| `/api/games` | Game management |
| `/api/platforms` | Gaming platform management |
| `/api/stations` | Gaming station management |
| `/api/sessions` | Gaming session bookings |
| `/api/customers` | Customer management |
| `/api/food-categories` | Food category management |
| `/api/food-menu-items` | Food menu management |
| `/api/food-orders` | Food order management |
| `/api/payments/cashfree` | Gaming session payments |
| `/api/food-payments/cashfree` | Food order payments |

The backend also provides a root endpoint for basic server availability checks.

## AI Conversation Management

GameZone AI uses temporary in-memory conversation storage.

- Conversations are isolated by authenticated user and conversation ID.
- Conversation history supports multi-turn interactions, including AI function calls and tool responses.
- The system retains a limited number of recent conversation turns.
- Conversations expire after a period of inactivity.
- Conversation history is not stored permanently in MongoDB.
- Server restarts clear the in-memory conversation history.

This approach supports contextual conversations while avoiding permanent storage of chat history.

## Deployment

The application is deployed using separate frontend and backend hosting services.

| Component | Hosting |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB |

The frontend communicates with the backend through the configured `VITE_API_URL` environment variable.

Ensure that production environment variables, database connectivity, CORS settings, and third-party service credentials are configured correctly before deployment.

## Security and Configuration

- Sensitive credentials are managed through environment variables.
- Authentication-protected routes use backend middleware.
- Administrative functionality is restricted through role-based authorization.
- Payment processing is handled through the Cashfree integration.
- Image uploads use Cloudinary.
- Email notifications use Brevo.

Never commit `.env` files, API keys, database credentials, or other sensitive configuration to version control.

---

*GameZone is a full-stack development project focused on combining gaming lounge operations, customer convenience, and AI-assisted workflows in a single platform.*