# Plannerly

### Plan together, travel better. ✈️

Plannerly is a collaborative travel planning web application designed to help groups organize trips in one shared workspace. It brings itineraries, expenses, destinations, preparation tasks, and group decisions together so travelers can plan and coordinate more easily.

<p align="center">
  <img src="assets/images/plannerly_wordmark.png" alt="Plannerly" width="320" />
</p>

<p align="center">
  <a href="https://plannerly-eight.vercel.app">Live Application</a> •
  <a href="https://plannerly-eight.vercel.app/download">Installation Guide</a>
</p>

---

## Screenshots

Screenshots below should be captured from the actual deployed Plannerly application.

### Trips Dashboard
![Plannerly Trips Dashboard](docs/screenshots/trips-dashboard.png)

### Calendar and Itinerary
![Plannerly Calendar](docs/screenshots/calendar.png)

### Budget Management
![Plannerly Budget](docs/screenshots/budget.png)

### Maps and Saved Places
![Plannerly Maps](docs/screenshots/maps.png)

### Checklist and Packing
![Plannerly Checklist](docs/screenshots/checklist.png)

### Polls and Group Decisions
![Plannerly Polls](docs/screenshots/polls.png)

### Profile and Trip Archive
![Plannerly Profile](docs/screenshots/profile.png)

---

## Features

- **Account Management** – Register, log in, authenticate with Google, and manage account information.
- **Trip Management** – Create trips, manage trip details, invite members, and collaborate through shared trip workspaces.
- **Calendar and Itinerary** – Organize activities by date, time, and location.
- **Budget Management** – Track expenses, payments, member balances, reimbursements, and group contributions.
- **Maps and Saved Places** – Search locations and save destinations to a shared trip map.
- **Trip Checklist** – Organize preparation tasks, assign responsibilities, and track packing progress.
- **Interactive Polls** – Create ranked-choice, budget-threshold, and swipe-based polls for group decisions.
- **Contextual Comments** – Discuss trips, activities, expenses, saved places, checklist items, and polls.
- **Profile and Trip Archive** – Manage profile information, view travel statistics, and access completed trips.
- **Role-Based Collaboration** – Support Admin, Editor, and Viewer permissions.
- **Responsive Interface** – Adapt the interface for desktop and mobile screens.
- **Dark Mode** – Switch between light and dark appearances.
- **Progressive Web App (PWA)** – Install Plannerly on supported devices through the browser.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React Native, Expo |
| Navigation | Expo Router |
| Language | TypeScript |
| Backend and Database | Supabase, PostgreSQL |
| Authentication | Supabase Auth, Google Sign-In |
| Maps | Leaflet, OpenStreetMap |
| Web Deployment | Vercel |
| Version Control | Git, GitHub |

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js and npm
- Git
- A code editor such as Visual Studio Code

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/calistoe/plannerly.git
   ```

2. Navigate to the project directory:

   ```bash
   cd plannerly
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Configure the required environment variables using your own Supabase and authentication configuration. Refer to the environment variable names used by the application. Do not commit your `.env` or `.env.local` files.

5. Start the development server:

   ```bash
   npx expo start
   ```

6. To run the web version:

   ```bash
   npx expo start --web
   ```

## Deployment

Plannerly's web application is deployed through Vercel.

- **Application:** https://plannerly-eight.vercel.app
- **Installation page:** https://plannerly-eight.vercel.app/download

The application can be accessed through a supported web browser. Mobile users can also add it to their home screen where supported.

## Project Structure

```text
plannerly/
├── assets/
│   ├── images/
│   └── sounds/
├── public/
│   └── icons/
├── scripts/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (tabs)/
│   │   ├── auth/
│   │   └── trip/
│   ├── components/
│   ├── contexts/
│   └── lib/
├── app.json
├── eas.json
├── package.json
├── vercel.json
└── README.md
```

## Notes

- An active internet connection is required for the application's shared features and backend services.
- Map search and map content depend on external OpenStreetMap-based services.
- Promotional codes and travel offers are manually entered and are not independently verified by Plannerly.
- The project is a web-based application with PWA installation support, not an App Store or Google Play Store release.

## Security

- Never commit environment files, private API keys, database credentials, or service-role keys.
- Keep backend access protected through appropriate authentication and database access policies.
- Use your own environment configuration when running the project locally.

---

<p align="center">
  **Plannerly — Plan together, travel better.**
</p>
