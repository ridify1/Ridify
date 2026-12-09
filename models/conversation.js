"use strict";

const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {

  class Conversation extends Model {

    static associate(models) {
      console.log("User model:", models.User);

      Conversation.hasMany(models.Message, {
        foreignKey: "conversationId",
        as: "messages"
      });

    }

  }


  Conversation.init({

    id: {
      allowNull: false,
      primaryKey: true,
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4
    },


    userOneId: {
      type: DataTypes.STRING,
      allowNull: false
    },


    userTwoId: {
      type: DataTypes.STRING,
      allowNull: false
    }


  }, {

    sequelize,
    modelName: "Conversation",
    tableName: "Conversations"

  });


  return Conversation;

};