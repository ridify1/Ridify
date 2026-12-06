"use strict";

module.exports = (sequelize, DataTypes) => {

  const Message = sequelize.define("Message", {

    id: {
      allowNull: false,
      primaryKey: true,
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4
    },

    conversationId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },

    senderId: {
      type: DataTypes.STRING,
      allowNull: false
    },

    content: {
      type: DataTypes.TEXT,
      allowNull: false
    },

    isRead:{
        type: DataTypes.BOOLEAN,
        defaultValue:false
        }

  });

  return Message;
};