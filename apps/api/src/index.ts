import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app';
import { isDemoMode } from './config';
import { seedDemoData } from './demo/seed';

const app = createApp();
const PORT = process.env.PORT || 3001;

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/iccmaker');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return true;
  } catch (e) {
    const error = e as Error;
    console.error(`Falha ao conectar no MongoDB: ${error.message}`);
    console.error('Certifique-se de que o MongoDB está rodando e que MONGO_URI está correto.');
    // A API continua no ar para não derrubar o `npm run dev`.
    return false;
  }
};

connectDB().then(async connected => {
  if (connected && isDemoMode()) {
    try {
      await seedDemoData();
    } catch (error) {
      console.error('Falha ao preparar os dados de demonstração:', error);
    }
  }
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}${isDemoMode() ? ' (modo demo)' : ''}`);
  });

  // Encerramento limpo: no container o Node é o PID 1 e ignoraria o SIGTERM sem este handler.
  const shutdown = (signal: string) => {
    console.log(`${signal} recebido, encerrando...`);
    server.close(() => void mongoose.disconnect().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
});
