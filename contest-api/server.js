if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const connectMongo = require('./config/mongo');
const setupSocket = require('./sockets/contestSocket');

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// Делаем io доступным из контроллеров (req.app.get('io'))
app.set('io', io);

async function start() {
  await connectMongo();          // подключаемся к MongoDB
  setupSocket(io);               // настраиваем Socket.IO
  server.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
  });
}

start();