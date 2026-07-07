// Vercel serverless entry point.
// Vercel automatically turns any file inside /api into a serverless function.
// Our Express app (defined in ../server.ts) already handles every /api/* route,
// so we simply import and re-export it here - Express apps are valid request
// handlers on Vercel's Node.js runtime.
import app from '../server';

export default app;
