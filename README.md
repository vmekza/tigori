# TIGORI

TIGORI is a mobile wellbeing app for young athletes and their coaches.

Players complete short daily check-ins, earn points and develop their avatar. Coaches can create teams, invite players and follow team wellbeing.

## Demo and installation

- [Watch demo video](https://vimeo.com/1182267883?fl=ip&fe=ec)
- [Install Android build](https://expo.dev/accounts/vmekza/projects/tigori/builds/fd1669f7-4f5b-4ccb-a238-057340eedb85)

## Screenshots

### Player app

<p align="center">
  <img src="docs/screenshots/player-home.png" width="180" alt="Player home screen">
  <img src="docs/screenshots/check-in.png" width="180" alt="Daily check-in screen">
  <img src="docs/screenshots/player-stats.png" width="180" alt="Player statistics screen">
</p>

### Coach app

<p align="center">
  <img src="docs/screenshots/coach-dashboard.png" width="180" alt="Coach dashboard screen">
  <img src="docs/screenshots/team-wellbeing.png" width="180" alt="Team wellbeing screen">
  <img src="docs/screenshots/player-detail-stats.jpg" width="180" alt="Individual player statistics screen for coach">
</p>

## Main features

### Player

- Join a team with a team code
- Complete daily sleep, stress and energy check-ins
- Earn points and develop an animal avatar
- View personal statistics and check-in history

### Coach

- Create teams and generate join codes
- View team and player check-in activity
- Review team wellbeing signals
- Open individual player statistics
- Identify players who may need attention

## Tech stack

**Mobile:** React Native, Expo, TypeScript, Expo Router, NativeWind

**Backend:** Node.js, Express, TypeScript, MongoDB, Mongoose, JWT

## Documentation

- [Product logic](docs/product-logic.md)
- [User flows](docs/user-flows.md)
- [Roadmap](docs/roadmap.md)
- [Feature ideas](docs/feature-ideas.md)

## Run locally

### Backend

```bash
cd backend
npm install
npm run dev
```

Create `backend/.env`:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
PORT=4000
```

### Frontend

```bash
cd frontend
npm install
npx expo start
```

## Status

MVP prototype under active development.
