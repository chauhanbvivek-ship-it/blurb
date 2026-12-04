# Blurb client

Standalone React frontend built with Vite and Material UI.

## Run locally

Start the API in another terminal first:

```bash
cd ../server
npm start
```

Then run the client:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite. By default, the client connects to `http://localhost:3000`. Set `VITE_API_BASE_URL` in `.env` to point it at another Blurb API instance.
