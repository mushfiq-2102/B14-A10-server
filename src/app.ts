import express, { type Express, type Request, type Response } from 'express';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './lib/auth.ts';
import router from './routes/index.ts';

const app: Express = express();

// Better Auth must be mounted before body parsers consume the request stream.
app.all('/api/auth/{*any}', toNodeHandler(auth));

// Parse URL-encoded bodies (SSLCommerz posts its notifications as a form)
app.use(express.urlencoded({ extended: true }));

app.use(express.json());

app.use('/api/v1', router);

app.get('/', (req: Request, res: Response) => {
  res.send('Blood Donation API is running.');
});

export default app;
