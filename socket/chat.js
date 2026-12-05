import pg from 'pg';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
  },
});

const ALLOWED_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/mp4': 'm4a',
  'audio/webm': 'webm',
  'audio/mpeg': 'mp3',
};

// Save message to Postgres and attach a temporary read URL if it has media
export async function saveMessage(senderId, { conversationId, content, messageType = 'text', mediaKey, mediaMetadata, tempId }) {
  const result = await db.query(
    `INSERT INTO messages (conversation_id, sender_id, content, message_type, media_key, media_metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, conversation_id, sender_id, content, message_type, media_key, media_metadata, status, created_at`,
    [conversationId, senderId, content || null, messageType, mediaKey || null, mediaMetadata || null]
  );

  const message = result.rows[0];
  message.tempId = tempId; // Echo back for optimistic UI matching

  if (message.media_key) {
    message.mediaUrl = await createReadUrl(message.media_key);
  }

  return message;
}

// Fetch paginated history with signed media URLs
export async function getMessages(conversationId, cursor, limit = 30) {
  const query = cursor
    ? `SELECT * FROM messages WHERE conversation_id = $1 AND created_at < $2 ORDER BY created_at DESC LIMIT $3`
    : `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT $2`;

  const params = cursor ? [conversationId, cursor, limit] : [conversationId, limit];
  const { rows } = await db.query(query, params);

  return Promise.all(
    rows.map(async (msg) => {
      if (msg.media_key) {
        msg.mediaUrl = await createReadUrl(msg.media_key);
      }
      return msg;
    })
  );
}

// Generate short-lived S3/R2 upload URL
export async function createUploadUrl(conversationId, mimeType, sizeBytes) {
  const ext = ALLOWED_TYPES[mimeType];
  if (!ext) throw new Error('Unsupported media type');
  if (sizeBytes > 15 * 1024 * 1024) throw new Error('File exceeds 15MB limit');

  const fileKey = `chat-media/${conversationId}/${crypto.randomUUID()}.${ext}`;
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: fileKey,
    ContentType: mimeType,
    ContentLength: sizeBytes,
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 60 });
  return { uploadUrl, fileKey };
}

// Helper: Generate temporary 1-hour view/play link
async function createReadUrl(fileKey) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key: fileKey,
  });
  return getSignedUrl(s3, command, { expiresIn: 3600 });
}

// import * as chatService from '../services/chat.service.js';

// export function registerChatHandlers(io, socket) {
//   const userId = socket.userId;

//   socket.on('send_message', async (payload, ack) => {
//     try {
//       // Delegate DB & Redis work to the service layer
//       const savedMessage = await chatService.saveMessage(userId, payload);
      
//       io.to(`user:${payload.recipientId}`).emit('new_message', savedMessage);
//       if (ack) ack({ status: 'ok', message: savedMessage });
//     } catch (err) {
//       if (ack) ack({ status: 'error', message: 'Failed to send' });
//     }
//   });

//   socket.on('typing', ({ recipientId, isTyping }) => {
//     io.to(`user:${recipientId}`).emit('user_typing', { senderId: userId, isTyping });
//   });
// }