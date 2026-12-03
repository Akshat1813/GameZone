# Gaming Lounge

A full-stack gaming lounge management application for browsing games, booking gaming sessions and stations, ordering food, making payments, and managing lounge operations.

## Features

### Customer Experience

- Register, log in, update profile, reset password, and manage account details
- Browse games, platforms, stations, and gaming session options
- Book gaming sessions and view booking history
- Add food items to a cart and place food orders
- Pay for sessions and food orders with Cashfree
- View session status and receive automated session reminder emails

### Admin Dashboard

- Manage games, platforms, stations, and gaming sessions
- Manage customers and booking statuses
- Manage food categories, menu items, stock, and availability
- View and update food orders
- Restore or remove deleted records

## Tech Stack

### Frontend

- React 19
- Vite 8
- React Router
- React Icons
- Cashfree JavaScript Checkout

### Backend

- Node.js
- Express 5
- MongoDB with Mongoose
- JSON Web Tokens
- bcryptjs
- Multer and Cloudinary
- Cashfree Payment Gateway
- Nodemailer
- node-cron

## Project Structure

```text
Gaming Lounge/
|-- client/                 # React and Vite frontend
|   |-- public/
|   `-- src/
|       |-- api/
|       |-- assets/
|       |-- components/
|       `-- pages/
`-- server/                 # Express and MongoDB backend
    |-- config/
    |-- controllers/
    |-- middlewares/
    |-- models/
    |-- routes/
    |-- services/
    |-- utils/
    `-- validators/
```

## Prerequisites

- Node.js 18 or newer
- npm
- MongoDB, either local or MongoDB Atlas
- A Cashfree account for payment processing
- A Cloudinary account for media uploads
- An email account with an app password for transactional emails

## Installation

From the project root, install the client and server dependencies:

```powershell
cd client
npm install

cd ..\server
npm install
```

## Environment Variables

Create a `server/.env` file with the following values:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/gaming-lounge
JWT_SECRET=replace_with_a_long_random_secret

CLIENT_URL=http://localhost:5173

CASHFREE_CLIENT_ID=your_cashfree_client_id
CASHFREE_CLIENT_SECRET=your_cashfree_client_secret

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

EMAIL_USER=your_email_address
EMAIL_APP_PASSWORD=your_email_app_password
```

Create a `client/.env` file if you need to override the default API URL:

```env
VITE_API_URL=http://localhost:5000/api
```

The frontend uses `http://localhost:5000/api` by default, and the backend uses port `5000` by default.

## Running the Application

Start the backend:

```powershell
cd server
npm run dev
```

The API health endpoint will be available at `http://localhost:5000/`.

Start the frontend in a second terminal:

```powershell
cd client
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173/`.

## Available Scripts

### Frontend

Run from `client/`:

- `npm run dev` starts the Vite development server
- `npm run build` creates a production build
- `npm run preview` serves the production build locally
- `npm run lint` runs ESLint

### Backend

Run from `server/`:

- `npm run dev` starts the server with Nodemon
- `npm start` starts the server with Node.js

## API Overview

The backend exposes routes for:

- Authentication: `/api/auth`
- Games: `/api/games`
- Platforms: `/api/platforms`
- Stations: `/api/stations`
- Gaming sessions: `/api/sessions`
- Customers: `/api/customers`
- Food categories: `/api/food-categories`
- Food menu items: `/api/food-menu-items`
- Food orders: `/api/food-orders`
- Session payments: `/api/payments/cashfree`
- Food payments: `/api/food-payments/cashfree`

The Cashfree webhook endpoint is:

```text
POST /api/payments/cashfree/webhook
```

For production payments, configure this webhook URL in the Cashfree dashboard and use the public HTTPS URL of your deployed backend.

## Production Build

Build the frontend:

```powershell
cd client
npm run build
```

The generated frontend files are written to `client/dist/`.

Set `VITE_API_URL` to the deployed backend API URL before creating the production build. The backend should use the production MongoDB URI, frontend URL, Cashfree credentials, Cloudinary credentials, and email credentials in its environment.

## Notes

- `CASHFREE_CLIENT_ID` and `CASHFREE_CLIENT_SECRET` are required to start the server.
- Uploaded media is served from the backend `/uploads` route.
- Authentication tokens are stored in browser local storage.
- The server starts a scheduled job that sends session reminder emails.
