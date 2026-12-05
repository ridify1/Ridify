"use strict";

module.exports = (sequelize, DataTypes) => {

  const Message = sequelize.define("Message", {

    conversationId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },

    senderId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },

    content: {
      type: DataTypes.TEXT,
      allowNull: false
    }

  });

  return Message;
};