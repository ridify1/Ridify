const {Conversation,Message}=require("../models");
const { Op } = require("sequelize");



exports.createConversation = async (req, res) => {

    try {

        const senderId = req.user.id; 

        const { receiverId } = req.body;


        if (!receiverId) {
            return res.status(400).json({
                message: "Receiver ID is required"
            });
        }

        if (senderId === receiverId) {
            return res.status(400).json({
                message: "You cannot create a conversation with yourself"
            });
        }


        let existingConversation = await Conversation.findOne({

            where: {

                [Op.or]: [

                    {
                        userOneId: senderId,
                        userTwoId: receiverId
                    },

                    {
                        userOneId: receiverId,
                        userTwoId: senderId
                    }

                ]

            }

        });


        if (!existingConversation) {

            existingConversation = await Conversation.create({

                userOneId: senderId,
                userTwoId: receiverId

            });

        }


        return res.status(200).json({

            success: true,
            message: "Conversation created successfully",
            conversation: existingConversation

        });


    } catch (error) {

        return res.status(500).json({

            message: error.message

        });

    }

};

exports.sendMessage = async (req, res) => {

    try {

        const senderId = req.user.id;

        const { conversationId, content } = req.body;


        const conversation = await Conversation.findOne({
            where: {
                id: conversationId,
                [Op.or]: [
                    {
                        userOneId: senderId
                    },
                    {
                        userTwoId: senderId
                    }
                ]
            }
        });


        if (!conversation) {
            return res.status(403).json({
                message: "You are not part of this conversation"
            });
        }


        const newMessage = await Message.create({

            conversationId,
            senderId,
            content

        });


        res.status(201).json({

            success: true,
            message: newMessage

        });


    } catch (error) {

        res.status(500).json({
            message: error.message
        });

    }

};


exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await Conversation.findOne({
      where: {
        id: conversationId,
        [Op.or]: [{ userOneId: req.user.id }, { userTwoId: req.user.id }]
      }
    });

    if (!conversation) {
      return res.status(403).json({ message: "Access denied" });
    }

    const messages = await Message.findAll({
      where: { conversationId },
      order: [["createdAt", "ASC"]]
    });

    res.status(200).json({
      success: true,
      messages
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};