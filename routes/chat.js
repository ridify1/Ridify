const router=require("express").Router();


const {createConversation,getMessages, sendMessage}=require("../controller/chat");
const { authenticate } = require('../middleware/auth');

/**
 * @swagger
 * tags:
 *   name: Chat
 *   description: User management and authentication
 */

/**
 * @swagger
 * /api/v1/chat/conversation:
 *   post:
 *     tags:
 *       - Chat
 *     summary: Create or get a conversation with another user
 *     description: Finds an existing conversation where the logged-in user is the first participant (userOne) and the given receiver is the second participant (userTwo). If none exists, a new one is created. The sender is always taken from the access token, never from the request body. The same endpoint is used for both creating and fetching, so it is safe to call every time a user opens a chat with someone. Returns 200 in both cases. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - receiverId
 *             properties:
 *               receiverId:
 *                 type: string
 *                 example: 6ab0f2ffa675b9e38dc41623
 *                 description: The ID of the user you want to chat with. Must be a different user from the one making the request.
 *     responses:
 *       200:
 *         description: Conversation created or retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 conversation:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       example: 3f9d2c71-5b8e-4a6d-9c1f-2e7a4b8d0c35
 *                       description: Unique ID of the conversation. Use it to send and fetch messages.
 *                     userOne:
 *                       type: string
 *                       example: 5cd1e3aab842a7f19be20517
 *                       description: ID of the user who started the conversation (the logged-in user)
 *                     userTwo:
 *                       type: string
 *                       example: 6ab0f2ffa675b9e38dc41623
 *                       description: ID of the other participant (the receiverId)
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:15:30.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:15:30.000Z
 *       401:
 *         description: Missing, invalid, or expired access token
 *       500:
 *         description: Internal server error
 */

router.post("/conversation", authenticate,createConversation);

/**
 * @swagger
 * /api/v1/chat/message:
 *   post:
 *     tags:
 *       - Chat
 *     summary: Send a message in a conversation
 *     description: Saves a new message in the given conversation. The sender is always taken from the access token, never from the request body. Before saving, the server checks that the conversation exists and that the logged-in user is one of its two participants. If either check fails, the same 403 response is returned, so the endpoint does not reveal which conversation IDs exist. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - conversationId
 *               - content
 *             properties:
 *               conversationId:
 *                 type: string
 *                 example: 3f9d2c71-5b8e-4a6d-9c1f-2e7a4b8d0c35
 *                 description: The ID of the conversation the message belongs to. You get it from the create conversation endpoint. The logged-in user must be a participant.
 *               content:
 *                 type: string
 *                 example: Hi, is the apartment still available?
 *                 description: The text of the message
 *     responses:
 *       201:
 *         description: Message sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                       example: 8b2e6f40-1c7d-4e93-a5b8-6d0f3c9a7e12
 *                       description: Unique ID of the message
 *                     conversationId:
 *                       type: string
 *                       example: 3f9d2c71-5b8e-4a6d-9c1f-2e7a4b8d0c35
 *                     senderId:
 *                       type: string
 *                       example: 5cd1e3aab842a7f19be20517
 *                       description: ID of the user who sent the message (the logged-in user)
 *                     content:
 *                       type: string
 *                       example: Hi, is the apartment still available?
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:16:02.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:16:02.000Z
 *       401:
 *         description: Missing, invalid, or expired access token
 *       403:
 *         description: You are not part of this conversation, or the conversation does not exist
 *       500:
 *         description: Internal server error
 */

router.post("/message", authenticate, sendMessage);

/**
 * @swagger
 * /api/v1/chat/messages/{conversationId}:
 *   get:
 *     tags:
 *       - Chat
 *     summary: Get all messages in a conversation
 *     description: Returns every message that belongs to the given conversation, sorted from oldest to newest (by createdAt, ascending). There is no pagination yet, so the full history is returned in one response. This route is protected and needs a valid access token in the Authorization header. Returns an empty array if the conversation has no messages, or if the conversationId does not match any conversation.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: string
 *         example: 3f9d2c71-5b8e-4a6d-9c1f-2e7a4b8d0c35
 *         description: The ID of the conversation whose messages you want. You get it from the create conversation endpoint.
 *     responses:
 *       200:
 *         description: Messages retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 messages:
 *                   type: array
 *                   description: Messages in chronological order, oldest first. Empty if there are none.
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         example: 8b2e6f40-1c7d-4e93-a5b8-6d0f3c9a7e12
 *                       conversationId:
 *                         type: string
 *                         example: 3f9d2c71-5b8e-4a6d-9c1f-2e7a4b8d0c35
 *                       senderId:
 *                         type: string
 *                         example: 5cd1e3aab842a7f19be20517
 *                         description: ID of the user who sent the message
 *                       text:
 *                         type: string
 *                         example: Hi, is the apartment still available?
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-05T10:16:02.000Z
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-05T10:16:02.000Z
 *       401:
 *         description: Missing, invalid, or expired access token
 *       500:
 *         description: Internal server error
 */

router.get("/messages/:conversationId", authenticate,getMessages);



module.exports=router;