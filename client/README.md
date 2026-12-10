# Nexora Commerce — Client

React 19 frontend for the Nexora Commerce multi-seller marketplace, built with Vite, React Router v7, Axios, and Tailwind CSS v4.

## Development

```bash
npm install
npm run dev        # http://localhost:5173  (proxies /api to localhost:5000)
```

## Production build

```bash
npm run build      # outputs to dist/
npm run preview    # preview the dist/ build locally
```

The production build is served by the nginx container defined in `client/Dockerfile` and `client/nginx.conf`. See the root `README.md` for Docker setup instructions.
