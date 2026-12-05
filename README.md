# AI Chatbot App (Next.js + Express + MongoDB + Socket.io)

## Quick start
1. Install Node 18+ and start MongoDB (`docker compose up -d`, or use a MongoDB Atlas URI).
2. `cp backend/.env.example backend/.env`  (Windows: copy the file manually) and edit it.
   - Add `OPENAI_API_KEY` for real AI replies. Without it, a built-in mock reply is used so the app still runs.
   - Set `ADMIN_EMAIL` to the email you will sign up with to get the Admin dashboard (/admin).
3. `npm run setup`   (installs everything)
4. `npm run dev`     (API on :5000, website on :3000)
5. Open http://localhost:3000

## Structure
- backend/  Express API, Socket.io, Mongoose models, JWT auth, OpenAI service
- frontend/ Next.js (pages router) + Tailwind CSS

## Deploy
Frontend -> Vercel (set NEXT_PUBLIC_API_URL). Backend -> Render/Railway (set env vars from .env.example, FRONTEND_URL). DB -> MongoDB Atlas.
