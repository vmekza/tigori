# TIGORI Product Logic

This document describes the current product logic of TIGORI.

## Product idea

TIGORI is a mobile wellbeing and motivation app for young athletes and coaches.

The app has two main roles:

- **Player**: completes daily wellbeing check-ins, earns points and develops an avatar.
- **Coach**: creates teams, invites players and follows wellbeing signals.

The app does not replace coaching, medical advice or parent communication. It makes wellbeing more visible in a simple, child-friendly way.

## Core product loop

### Player loop

1. Player opens TIGORI.
2. Player completes a short daily check-in.
3. Player earns points.
4. Player uses points to develop the avatar.
5. Player sees personal progress.
6. Player returns the next day.

### Coach loop

1. Coach creates a team.
2. Coach shares the join code with players.
3. Players submit daily check-ins.
4. Coach reviews the team wellbeing overview.
5. Coach opens an individual player view if needed.
6. Coach notices signals and can talk to the player or adapt communication/training.

## Player logic

### Joining a team

A player joins a team with a join code shared by the coach.

Current flow:

1. Coach creates a team.
2. TIGORI generates a join code.
3. Player enters the join code.
4. Player creates a profile.
5. Player pick up his avatar

### Player profile

Current profile data includes:

- player name
- team connection
- avatar name
- avatar number
- PIN for login

### Daily check-in

The player answers three questions:

- Sleep: how well did the player sleep?
- Stress: how stressed does the player feel?
- Energy: how much energy does the player have?

Each answer uses a 1-5 scale.

Current rules:

- one check-in per day
- check-in gives points
- check-in contributes to player statistics
- check-in data becomes visible to the coach as wellbeing information

### Avatar and points

The avatar is the motivation layer of the app.

Current logic:

- player earns points from check-ins
- points can be used to train and develop the avatar
- avatar skills are connected to sport:
  - skating
  - stamina
  - stick
  - focus

Avatar progression should feel like encouragement, not judgment.

### Player statistics

The player can see:

- check-ins in selected period
- streak
- best streak
- latest check-in
- sleep, stress and energy values
- chart for selected metric
- check-in history

## Coach logic

### Coach account

The coach registers and logs in.

### Team creation

The coach creates a team with:

- team name
- sport
- age group
- join code

### Coach dashboard

The coach sees created teams, sport, age group and join code.

### Team wellbeing overview

The coach opens a team and sees:

- player list
- check-in count
- latest check-in date
- attention status
- wellbeing signals such as high stress

### Individual player statistics

The coach can open an individual player view.

This view shows:

- player name, his avatar name and number
- check-ins in selected period
- streak
- average sleep, stress and energy
- attention tag, for example high stress
- chart for selected metric
- list of daily check-ins

## Attention logic

TIGORI can show when a player may need attention.

Possible signals:

- high stress
- low sleep
- low energy
- negative trend
- missing check-ins

The goal is to help the coach notice and support the player, not to label the player.

## MVP scope

The MVP should stay focused on the core loop:

- coach can create a team
- player can join a team
- player can complete daily check-ins
- player can earn points and develop avatar
- player can see personal statistics
- coach can see team wellbeing overview
- coach can open individual player statistics
- coach can identify players who may need attention
