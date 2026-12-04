import dotenv from 'dotenv';
import { app } from './app';
import { assertConfig } from './config';

dotenv.config({ quiet: true });
assertConfig();

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`API en http://localhost:${port}`);
});
