function setupSocket(io) {
  io.on('connection', (socket) => {
    console.log('Пользователь подключился:', socket.id);

    socket.on('join_contest', (contestId) => {
      socket.join(contestId);
      socket.to(contestId).emit('user_joined', {
        message: 'Новый пользователь присоединился к просмотру'
      });
    });

    socket.on('leave_contest', (contestId) => {
      socket.leave(contestId);
      socket.to(contestId).emit('user_left', {
        message: 'Пользователь покинул страницу'
      });
    });

    socket.on('disconnect', () => {
      console.log('Пользователь отключился:', socket.id);
    });
  });
}

module.exports = setupSocket;