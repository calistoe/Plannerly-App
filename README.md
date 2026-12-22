# Plannerly

<p align="center">
  <img src="assets/images/plannerly_wordmark.png" alt="Plannerly" width="420" />
</p>

<h3 align="center">Plan trips together. Stay organized. Travel better.</h3>

<p align="center">
  A collaborative travel planning application that brings itineraries, budgeting, maps, checklists, and group decisions together in one shared workspace.
</p>

<p align="center">
  <a href="https://plannerly-eight.vercel.app/">Live Application</a> •
  <a href="https://plannerly-eight.vercel.app/download">Install Plannerly</a> •
  <a href="https://github.com/calistoe/plannerly">GitHub Repository</a>
</p>

---

## Overview

Plannerly is a collaborative travel planning application designed to simplify how groups organize and manage their trips.

Instead of using separate applications for itineraries, expenses, maps, tasks, and group decisions, Plannerly provides a centralized workspace where trip members can plan together and keep important travel information organized.

The application supports mobile and desktop experiences, with shared trip information and role-based access for members.

## Screenshots

### Authentication

**Login**

![Plannerly Login](docs/screenshots/login.png)

**Sign Up**

![Plannerly Sign Up](docs/screenshots/signup.png)

### Trip Management

**Trips Dashboard**

![Plannerly Trips Dashboard](docs/screenshots/trips-dashboard.png)

### Trip Planning and Organization

**Calendar and Itinerary**

![Plannerly Calendar and Itinerary](docs/screenshots/calendar-itinerary.png)

**Budget Management**

![Plannerly Budget](docs/screenshots/budget.png)

**Interactive Maps**

![Plannerly Maps](docs/screenshots/maps.png)

**Shared Checklist**

![Plannerly Checklist](docs/screenshots/checklist.png)

**Group Polls**

![Plannerly Polls](docs/screenshots/polls.png)

### User Profile

![Plannerly Profile](docs/screenshots/profile.png)

### Desktop Experience

**Expanded Sidebar**

![Plannerly Expanded Desktop Sidebar](docs/screenshots/desktop-sidebar-expanded.png)

**Collapsed Sidebar**

![Plannerly Collapsed Desktop Sidebar](docs/screenshots/desktop-sidebar-collapsed.png)

---

## Features

### 1. Authentication and User Accounts
- User registration and login.
- Email-based authentication.
- Google authentication.
- Profile management.

### 2. Trip Management
- Create, view, and manage trips.
- Manage trip details and members.
- Invite members using invitation codes.
- Assign administrator, editor, and viewer roles.
- Switch between active trips.

### 3. Calendar and Itinerary
- Organize trip activities through a shared calendar.
- Schedule and manage itinerary activities.
- Keep trip schedules accessible to members.

### 4. Budget Management
- Record and track trip expenses.
- Manage expense payers and participant splits.
- Track repayments.
- Manage shared group funds.
- Monitor trip spending.

### 5. Maps and Saved Locations
- Explore destinations through interactive maps.
- Save important trip locations.
- Use OpenStreetMap-based mapping.

### 6. Shared Checklist
- Create and organize trip tasks.
- Claim or assign checklist items.
- Track task completion.
- Monitor packing readiness.

### 7. Group Polls
- Create polls for group decisions.
- Compare travel options.
- Support ranked, budget-based, and swipe-style voting.

### 8. Collaboration
- Add comments to trips and related planning items.
- Collaborate on activities, expenses, polls, checklists, and saved places.
- Share trip information with other members.
- Apply role-based permissions.

### 9. Profile and Personalization
- View completed trips.
- Track unique destinations.
- Edit profile information.
- Switch between light and dark themes.

### 10. Responsive Experience
- Mobile-friendly navigation.
- Desktop sidebar with expanded and collapsed layouts.
- Progressive Web App installation support on compatible devices.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Framework | Expo SDK 58 |
| Frontend | React Native |
| Language | TypeScript |
| Navigation | Expo Router |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Maps | Leaflet, OpenStreetMap |
| Hosting and Deployment | Vercel |
| Version Control | Git, GitHub |
| Development Environment | Visual Studio Code |

---

## Application Architecture

Plannerly uses Expo and React Native to build its application interface, with Expo Router managing application navigation.

Supabase provides the backend infrastructure, including authentication and PostgreSQL database services. Row Level Security (RLS) policies help enforce access restrictions based on trip membership and assigned roles.

The web version is generated through Expo's web export and deployed using Vercel.

---

## Getting Started

### Prerequisites

Before running the project locally, make sure you have:

- Node.js and npm installed.
- Git installed.
- A Supabase account and project.
- A code editor such as Visual Studio Code.

### 1. Clone the Repository

```bash
git clone https://github.com/calistoe/plannerly.git
cd plannerly
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root directory.

Add the following variables:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Replace the placeholder values with the corresponding credentials from your Supabase project.

**Important:** Never commit `.env`, `.env.local`, service role keys, or other private credentials to GitHub.

### 4. Run the Development Server

```bash
npx expo start
```

To run the web application:

```bash
npx expo start --web
```

### 5. Build the Web Application

```bash
npx expo export --platform web
```

The generated web files will be placed in the `dist` directory.

---

## Deployment

Plannerly's web application is deployed through Vercel.

**Production URL:** https://plannerly-eight.vercel.app/

To generate and deploy an updated web build:

```bash
npx expo export --platform web
node scripts/configure-pwa.cjs
vercel --prod
```

---

## Security

Plannerly uses Supabase authentication and database access policies to protect application data.

- Supabase Auth manages user authentication.
- Row Level Security policies control database access.
- Trip roles determine member permissions.
- Environment variables are excluded from version control.
- Sensitive service credentials should never be exposed in client-side code.

---

## Future Improvements

Potential enhancements for future development include:

- Offline trip access and synchronization.
- Push notifications and trip reminders.
- Enhanced destination discovery.
- Additional mapping and navigation capabilities.
- Further usability testing and performance improvements.

---

## Project Information

**Project:** Plannerly  
**Category:** Collaborative Travel Planning Application  
**Platform:** Mobile and Web  
**Deployment:** Vercel  
**Backend:** Supabase  

**Live Application:** https://plannerly-eight.vercel.app/  
**GitHub Repository:** https://github.com/calistoe/plannerly

