# Threads of Hope

Threads of Hope is a web-based cloth donation platform that connects donors with partner NGOs, tracks donations and rewards, and lets donors share inspiring feedback stories.

**Live Demo:** [https://threads-of-hope-jet.vercel.app/](https://threads-of-hope-jet.vercel.app/)

## Features

- **User Registration & Login:** Password-hashed authentication (`bcryptjs`) with persistent MongoDB-backed sessions (`express-session` + `connect-mongo`).
- **Real-Time Donor Dashboard:** View total donations, rewards earned, recent donation history, and submit or update your personal feedback story.
- **Donation Scheduling:** Submit cloth type (`Men`, `Women`, `Kids`, `Others`), quantity, and pick-up address with a ₹50 delivery fee notice.
- **Rewards System:** Automatically awards 1 reward for every 2 completed donations.
- **Informational Pages:** Dedicated pages for Inspiring Stories, Our Mission, How We Work, How to Donate, Events, Our Impact, Partner NGOs, and Contact Us.

## Technologies Used

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, EJS templates, Font Awesome
- **Backend:** Node.js, Express.js
- **Database & Sessions:** MongoDB, Mongoose, `connect-mongo`, `express-session`
- **Security:** `bcryptjs` password hashing
- **Deployment:** Vercel (Express Serverless) + MongoDB Atlas

## Project Structure

```text
Threads-of-Hope/
├── index.js          # Express app, routes, auth/session & MongoDB connection
├── init.js           # Optional seed script for sample users
├── models/
│   └── chat.js       # Mongoose User and DonationHistory schemas
├── public/           # Static HTML pages, CSS, client JS, and media assets
├── views/            # EJS templates (login, register, dashboard, donate)
└── package.json
```

## Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/keshavdhiman-4/Threads-of-Hope.git
   cd Threads-of-Hope
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Ensure MongoDB is running locally (`mongodb://127.0.0.1:27017/toh`), or set `MONGODB_URI` / `MONGO_URL` in your environment.
4. *(Optional)* Seed sample users into the local database:
   ```bash
   node init.js
   ```
5. Start the server:
   ```bash
   npm start
   ```
6. Open `http://localhost:8080` in your browser.

## Environment Variables (Production / Vercel)

Set the following environment variables in your Vercel project when deploying:

- `MONGODB_URI` (or `MONGO_URL`): MongoDB Atlas connection string
- `SESSION_SECRET`: Secret key used to sign session cookies
- `PORT`: *(Optional locally)* Server port (defaults to `8080`)

## Contribution Guidelines

1. Fork the repository.
2. Create a feature branch:
   ```bash
   git checkout -b feature-name
   ```
3. Commit your changes:
   ```bash
   git commit -m "Add feature name"
   ```
4. Push to the branch:
   ```bash
   git push origin feature-name
   ```
5. Open a pull request.

---

**Join Threads of Hope today and make a difference in someone's life!**
