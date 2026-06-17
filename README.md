# Smart Resume Analysis Assistant - Vercel Single Platform Version

This version removes the separate FastAPI/Render backend. The whole app runs on Vercel:

- Frontend: Next.js App Router
- Backend API: Next.js API Route at `/api/analyse`
- AI: OpenAI API
- Resume parsing: PDF, DOCX, TXT, Markdown, and image input
- History: browser localStorage, with delete and clear-all support

## Local setup

```bash
npm install
```

Create `.env.local`:

```env
OPENAI_API_KEY=your_new_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

Run locally:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Deploy to Vercel

1. Push this folder to GitHub.
2. Import the GitHub repo in Vercel.
3. Add Environment Variables in Vercel:

```env
OPENAI_API_KEY=your_new_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

4. Deploy.

You do not need Render anymore.

## Important notes

- Do not expose your OpenAI API key in frontend code. This project keeps it inside the server-side API route.
- History is saved in the user's browser local storage. It is not shared across devices.
- Vercel serverless file upload limits apply. Keep demo files reasonably small.
