"use strict";

const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {

  class Message extends Model {

    static associate(models) {

      Message.belongsTo(models.Conversation, {
        foreignKey: "conversationId",
        as: "conversation"
      });

    }

  }


  Message.init({

    id: {
      allowNull: false,
      primaryKey: true,
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4
    },


    conversationId: {
      type: DataTypes.UUID,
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


    isRead: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    }


  }, {

    sequelize,
    modelName: "Message",
    tableName: "Messages"

  });


  return Message;

};