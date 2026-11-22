# MyTurn - Smart Queue Management System

MyTurn is a web-based smart queue management application that helps organisations manage token bookings, queues and service workflows.

## Technology Stack

- Frontend: React, TypeScript, Vite
- Backend: Node.js, Express, TypeScript
- Database: PostgreSQL / Amazon RDS
- AWS: Amazon SES, SNS and CloudWatch

## Project Structure

- client - Frontend application
- server - Backend API
- docs - Project documentation

## Run Frontend

cd client
npm install
npm run dev

## Run Backend

cd server
npm install
npm run dev

## Environment Configuration

Configure the required backend environment variables in server/.env before running the application.

Never publish passwords, database URLs, JWT secrets or AWS credentials.

## Security

Private environment files, database backups and credentials must not be committed to GitHub.
