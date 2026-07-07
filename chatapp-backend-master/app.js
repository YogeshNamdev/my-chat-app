import express from "express";
import { connectDB } from "./utils/features.js";
import { errorMiddleware } from "./middlewares/error.js";
import cookieParser from "cookie-parser";
import { Server } from "socket.io";
import { createServer } from "http";
import cors from "cors";
import path from "path";
import {
  CHAT_JOINED,
  CHAT_LEAVED,
  NEW_MESSAGE,
  NEW_MESSAGE_ALERT,
  ONLINE_USERS,
  START_TYPING,
  STOP_TYPING,
} from "./constants/events.js";
import { getSockets } from "./lib/helper.js";
import { Message } from "./models/message.js";
import { Chat } from "./models/chat.js";
import { corsOptions } from "./constants/config.js";
import {
  adminSecretKey,
  envMode,
  mongoDBName,
  mongoURI,
  port,
  userSocketIDs,
} from "./constants/runtime.js";
import { socketAuthenticator } from "./middlewares/auth.js";

import userRoute from "./routes/user.js";
import chatRoute from "./routes/chat.js";
import adminRoute from "./routes/admin.js";
import noteRoute from "./routes/note.js";
const onlineUsers = new Set();

connectDB(mongoURI, mongoDBName);

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: corsOptions,
});

app.set("io", io);

// Using Middlewares Here
app.use(express.json());
app.use(cookieParser());
app.use(cors(corsOptions));
app.use(
  "/uploads",
  express.static(path.resolve(process.cwd(), "uploads"), {
    maxAge: "7d",
    immutable: true,
  })
);

app.use("/api/v1/user", userRoute);
app.use("/api/v1/chat", chatRoute);
app.use("/api/v1/admin", adminRoute);
app.use("/api/v1/note", noteRoute);

app.get("/", (req, res) => {
  res.send("Hello World");
});

io.use((socket, next) => {
  cookieParser()(
    socket.request,
    socket.request.res,
    async (err) => await socketAuthenticator(err, socket, next)
  );
});

io.on("connection", (socket) => {
  const user = socket.user;
  userSocketIDs.set(user._id.toString(), socket.id);

  socket.on(NEW_MESSAGE, async ({ chatId, members = [], message, mentions = [], replyTo }) => {
    try {
      const chat = await Chat.findById(chatId).populate("members", "name");
      if (!chat) return;

      const chatMemberIds = chat.members.map((member) => member._id.toString());
      if (!chatMemberIds.includes(user._id.toString())) return;

      const requestedMentionIds = new Set(
        mentions.map((mention) => mention.toString())
      );
      const validMentions = chat.groupChat
        ? chat.members
            .filter((member) => requestedMentionIds.has(member._id.toString()))
            .map((member) => ({
              user: member._id,
              name: member.name,
            }))
        : [];
      let replySnapshot;

      if (replyTo) {
        const originalMessage = await Message.findOne({
          _id: replyTo,
          chat: chatId,
        })
          .populate("sender", "name")
          .lean();

        if (originalMessage) {
          replySnapshot = {
            message: originalMessage._id,
            content: originalMessage.deleted
              ? "This message was deleted."
              : originalMessage.content,
            attachments: (originalMessage.attachments || []).map((attachment) => ({
              original_name: attachment.original_name,
              file_type: attachment.file_type,
            })),
            sender: originalMessage.sender
              ? {
                  user: originalMessage.sender._id,
                  name: originalMessage.sender.name,
                }
              : undefined,
            deleted: Boolean(originalMessage.deleted),
          };
        }
      }

      const messageForDB = {
        content: message,
        sender: user._id,
        chat: chatId,
        mentions: validMentions,
        ...(replySnapshot ? { replyTo: replySnapshot } : {}),
      };

      const createdMessage = await Message.create(messageForDB);
      const messageForRealTime = {
        ...messageForDB,
        _id: createdMessage._id,
        sender: {
          _id: user._id,
          name: user.name,
        },
        createdAt: createdMessage.createdAt,
      };

      const membersSocket = getSockets(chatMemberIds);
      io.to(membersSocket).emit(NEW_MESSAGE, {
        chatId,
        message: messageForRealTime,
      });
      io.to(membersSocket).emit(NEW_MESSAGE_ALERT, {
        chatId,
        mentionedUserIds: validMentions.map((mention) => mention.user.toString()),
      });
    } catch (error) {
      throw new Error(error);
    }
  });

  socket.on(START_TYPING, ({ members, chatId }) => {
    const membersSockets = getSockets(members);
    socket.to(membersSockets).emit(START_TYPING, { chatId });
  });

  socket.on(STOP_TYPING, ({ members, chatId }) => {
    const membersSockets = getSockets(members);
    socket.to(membersSockets).emit(STOP_TYPING, { chatId });
  });

  socket.on(CHAT_JOINED, ({ userId, members }) => {
    onlineUsers.add(userId.toString());

    const membersSocket = getSockets(members);
    io.to(membersSocket).emit(ONLINE_USERS, Array.from(onlineUsers));
  });

  socket.on(CHAT_LEAVED, ({ userId, members }) => {
    onlineUsers.delete(userId.toString());

    const membersSocket = getSockets(members);
    io.to(membersSocket).emit(ONLINE_USERS, Array.from(onlineUsers));
  });

  socket.on("disconnect", () => {
    userSocketIDs.delete(user._id.toString());
    onlineUsers.delete(user._id.toString());
    socket.broadcast.emit(ONLINE_USERS, Array.from(onlineUsers));
  });
});

app.use(errorMiddleware);

server.listen(port, () => {
  console.log(`Server is running on port ${port} in ${envMode} Mode`);
});

export { envMode, adminSecretKey, userSocketIDs };
