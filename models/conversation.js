"use strict";

module.exports = (sequelize, DataTypes) => {

  const Conversation = sequelize.define("Conversation", {

    userOneId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },

    userTwoId: {
      type: DataTypes.INTEGER,
      allowNull: false
    }

  });

  return Conversation;
};