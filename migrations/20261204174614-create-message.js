'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('messages', {
      id:{
        type:Sequelize.UUID,
        defaultValue:Sequelize.UUIDV4,
        primaryKey:true
        },
      
      
      conversationId:{
        type:Sequelize.UUID,
        allowNull:false
        },
      
      
      senderId:{
        type:Sequelize.UUID,
        allowNull:false
        },
      
      
      receiverId:{
        type:Sequelize.UUID,
        allowNull:false
        },
      
      
      message:{
        type:Sequelize.TEXT,
        allowNull:false
        },
      
      
      isRead:{
        type:Sequelize.BOOLEAN,
        defaultValue:false
        }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('messages');
  }
};