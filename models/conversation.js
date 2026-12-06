"use strict";

module.exports = (sequelize, DataTypes) => {

  const Conversation = sequelize.define("Conversation", {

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
    },


  });

  return Conversation;
};