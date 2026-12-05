const {conversation,message}=require("../models");
const { Op } = require("sequelize");



// create conversation

exports.createConversation=async(req,res)=>{

try{


const senderId=req.user.id;

const {receiverId}=req.body;



let conversation = await Conversation.findOne({
  where: {
    [Op.or]: [
      { userOne: senderId, userTwo: receiverId },
      { userOne: receiverId, userTwo: senderId }
    ]
  }
});



if(!conversation){

conversation=
await Conversation.create({

userOne:senderId,
userTwo:receiverId

});

}



res.status(200).json({

success:true,
conversation

});


}catch(error){

res.status(500).json({
message:error.message
});

}

};





// get messages

exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;

    const conversation = await Conversation.findOne({
      where: {
        id: conversationId,
        [Op.or]: [{ userOne: req.user.id }, { userTwo: req.user.id }]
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