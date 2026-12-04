'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Добавляем колонку без ограничений (пока разрешаем NULL)
    await queryInterface.addColumn('Users', 'nickname', {
      type: Sequelize.STRING,
      allowNull: true
    });

    // 2. Заполняем уникальными значениями на основе id
    await queryInterface.sequelize.query(
      `UPDATE "Users" SET nickname = 'user_' || id WHERE nickname IS NULL;`
    );

    // 3. Теперь запрещаем NULL
    await queryInterface.changeColumn('Users', 'nickname', {
      type: Sequelize.STRING,
      allowNull: false
    });

    // 4. Добавляем уникальный индекс
    await queryInterface.addConstraint('Users', {
      fields: ['nickname'],
      type: 'unique',
      name: 'users_nickname_unique'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint('Users', 'users_nickname_unique');
    await queryInterface.removeColumn('Users', 'nickname');
  }
};