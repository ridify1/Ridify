const { Server } = require("socket.io");
const { message } =require("../models");

let io;
const onlineUsers=new Map();

const initializeSocket = (server, io) => {
    io = new Server(server, {
        cors: {
            origin: "*"
        }
    });

    io.on("connection", (socket) => {
        console.log("Socket connected:", socket.id);

        socket.on("join", "user-online", (userId) => {
            socket.join(userId);
            onlineUsers.set(
                userId,
                socket.id
                );
            console.log(`${userId} joined notification room`);
        });

        // send message

        socket.on("send-message",async(data)=>{
        const {conversationId, senderId, receiverId, message }=data;

        const newMessage=
        await Message.create({ conversationId, senderId, receiverId, message});

        // send to receiver

        const receiverSocket = onlineUsers.get(receiverId);

        if(receiverSocket){

        io.to(receiverSocket).emit("receive-message", newMessage);}


        // send back to sender

        socket.emit( "message-sent", newMessage);


        });

        socket.on("disconnect", () => {
            for(
            const [userId,socketId]
            of onlineUsers
            ){

            if(socketId===socket.id){

            onlineUsers.delete(userId);

            }

            }
            console.log("Socket disconnected");
        });
    });

    return io;
};

const getIO = () => {
    if (!io) {
        throw new Error("Socket.IO not initialized");
    }

    return io;
};

module.exports = {
    initializeSocket,
    getIO
};