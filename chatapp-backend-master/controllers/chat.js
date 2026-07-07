import { TryCatch } from "../middlewares/error.js";
import { ErrorHandler } from "../utils/utility.js";
import { Chat } from "../models/chat.js";
import { Types } from "mongoose";
import {
  deleteFilesFromLocalStorage,
  emitEvent,
  getLocalStorageFileUrl,
  normalizeLocalStorageAttachments,
  uploadFilesToLocalStorage,
} from "../utils/features.js";
import {
  ALERT,
  MESSAGE_DELETED,
  MESSAGE_EDITED,
  NEW_MESSAGE,
  NEW_MESSAGE_ALERT,
  REFETCH_CHATS,
} from "../constants/events.js";
import { getOtherMember, hasGroupAdminRights } from "../lib/helper.js";
import { User } from "../models/user.js";
import { Message } from "../models/message.js";

const messagesPerPage = 20;

const escapeRegex = (value = "") => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const stripHtml = (value = "") =>
  value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const createGroupSystemMessage = async (req, chatId, members, content) => {
  const message = await Message.create({
    content,
    chat: chatId,
    system: true,
  });

  const messageForRealTime = {
    _id: message._id,
    content,
    chat: chatId,
    system: true,
    createdAt: message.createdAt,
  };

  emitEvent(req, NEW_MESSAGE, members, {
    chatId,
    message: messageForRealTime,
  });

  emitEvent(req, NEW_MESSAGE_ALERT, members, { chatId });
};

const newGroupChat = TryCatch(async (req, res, next) => {
  const { name, members } = req.body;

  const creator = await User.findById(req.user, "permissions role");
  if (!creator?.permissions?.createGroup && creator?.role !== "admin") {
    return next(new ErrorHandler("You are not allowed to create groups", 403));
  }

  const allMembers = [...members, req.user];

  await Chat.create({
    name,
    groupChat: true,
    creator: req.user,
    groupAdmins: [],
    members: allMembers,
  });

  emitEvent(req, ALERT, allMembers, `Welcome to ${name} group`);
  emitEvent(req, REFETCH_CHATS, members);

  return res.status(201).json({
    success: true,
    message: "Group Created",
  });
});

const getMyChats = TryCatch(async (req, res, next) => {
  const chats = await Chat.find({ members: req.user }).populate(
    "members",
    "name avatar"
  );

  const transformedChats = chats.map(({ _id, name, members, groupChat }) => {
    const otherMember = getOtherMember(members, req.user);

    return {
      _id,
      groupChat,
      avatar: groupChat
        ? members.slice(0, 3).map(({ avatar }) => getLocalStorageFileUrl(avatar))
        : [getLocalStorageFileUrl(otherMember.avatar)],
      name: groupChat ? name : otherMember.name,
      members: members.reduce((prev, curr) => {
        if (curr._id.toString() !== req.user.toString()) {
          prev.push(curr._id);
        }
        return prev;
      }, []),
    };
  });

  return res.status(200).json({
    success: true,
    chats: transformedChats,
  });
});

const getMyGroups = TryCatch(async (req, res, next) => {
  const chats = await Chat.find({
    members: req.user,
    groupChat: true,
    $or: [{ creator: req.user }, { groupAdmins: req.user }],
  }).populate("members", "name avatar");

  const groups = chats.map(({ members, _id, groupChat, name }) => ({
    _id,
    groupChat,
    name,
    avatar: members.slice(0, 3).map(({ avatar }) => getLocalStorageFileUrl(avatar)),
  }));

  return res.status(200).json({
    success: true,
    groups,
  });
});

const addMembers = TryCatch(async (req, res, next) => {
  const { chatId, members } = req.body;

  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));

  if (!hasGroupAdminRights(chat, req.user))
    return next(new ErrorHandler("You are not allowed to add members", 403));

  const allNewMembersPromise = members.map((i) => User.findById(i, "name"));

  const allNewMembers = await Promise.all(allNewMembersPromise);

  const uniqueMembers = allNewMembers
    .filter((i) => !chat.members.includes(i._id.toString()))
    .map((i) => i._id);

  chat.members.push(...uniqueMembers);

  if (chat.members.length > 250)
    return next(new ErrorHandler("Group members limit reached", 400));

  await chat.save();

  const allUsersName = allNewMembers.map((i) => i.name).join(", ");

  emitEvent(
    req,
    ALERT,
    chat.members,
    `${allUsersName} has been added in the group`
  );

  emitEvent(req, REFETCH_CHATS, chat.members);

  return res.status(200).json({
    success: true,
    message: "Members added successfully",
  });
});

const removeMember = TryCatch(async (req, res, next) => {
  const { userId, chatId } = req.body;

  const [chat, userThatWillBeRemoved] = await Promise.all([
    Chat.findById(chatId),
    User.findById(userId, "name"),
  ]);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));

  if (!hasGroupAdminRights(chat, req.user))
    return next(new ErrorHandler("You are not allowed to remove members", 403));

  if (chat.members.length <= 3)
    return next(new ErrorHandler("Group must have at least 3 members", 400));

  const allChatMembers = chat.members.map((i) => i.toString());

  chat.members = chat.members.filter(
    (member) => member.toString() !== userId.toString()
  );
  chat.groupAdmins = (chat.groupAdmins || []).filter(
    (admin) => admin.toString() !== userId.toString()
  );

  if (chat.creator?.toString() === userId.toString()) {
    chat.creator =
      chat.members.find((member) => member.toString() === req.user.toString()) ||
      chat.members[0];
  }

  await chat.save();

  await createGroupSystemMessage(
    req,
    chatId,
    allChatMembers,
    `${userThatWillBeRemoved.name} has been removed from the group`
  );

  emitEvent(req, REFETCH_CHATS, allChatMembers);

  return res.status(200).json({
    success: true,
    message: "Member removed successfully",
  });
});

const leaveGroup = TryCatch(async (req, res, next) => {
  const chatId = req.params.id;

  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));

  const remainingMembers = chat.members.filter(
    (member) => member.toString() !== req.user.toString()
  );

  if (remainingMembers.length < 3)
    return next(new ErrorHandler("Group must have at least 3 members", 400));

  if (chat.creator.toString() === req.user.toString()) {
    const randomElement = Math.floor(Math.random() * remainingMembers.length);
    const newCreator = remainingMembers[randomElement];
    chat.creator = newCreator;
  }

  chat.members = remainingMembers;
  chat.groupAdmins = (chat.groupAdmins || []).filter(
    (admin) => admin.toString() !== req.user.toString()
  );

  const [user] = await Promise.all([
    User.findById(req.user, "name"),
    chat.save(),
  ]);

  await createGroupSystemMessage(
    req,
    chatId,
    chat.members,
    `${user.name} has left the group`
  );

  emitEvent(req, REFETCH_CHATS, [...chat.members, req.user]);

  return res.status(200).json({
    success: true,
    message: "Leave Group Successfully",
  });
});

const sendAttachments = TryCatch(async (req, res, next) => {
  const { chatId } = req.body;

  const files = req.files || [];

  if (files.length < 1)
    return next(new ErrorHandler("Please Upload Attachments", 400));

  if (files.length > 5)
    return next(new ErrorHandler("Files Can't be more than 5", 400));

  const [chat, me] = await Promise.all([
    Chat.findById(chatId),
    User.findById(req.user, "name"),
  ]);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (files.length < 1)
    return next(new ErrorHandler("Please provide attachments", 400));

  //   Upload files here
  const attachments = await uploadFilesToLocalStorage(files);

  const messageForDB = {
    content: "",
    attachments,
    sender: me._id,
    chat: chatId,
  };

  const messageForRealTime = {
    ...messageForDB,
    sender: {
      _id: me._id,
      name: me.name,
    },
  };

  const message = await Message.create(messageForDB);

  emitEvent(req, NEW_MESSAGE, chat.members, {
    message: messageForRealTime,
    chatId,
  });

  emitEvent(req, NEW_MESSAGE_ALERT, chat.members, { chatId });

  return res.status(200).json({
    success: true,
    message,
  });
});

const editMessage = TryCatch(async (req, res, next) => {
  const messageId = req.params.id;
  const { content, mentions = [] } = req.body;

  if (!Types.ObjectId.isValid(messageId))
    return next(new ErrorHandler("Invalid message ID", 400));

  const message = await Message.findById(messageId);
  if (!message) return next(new ErrorHandler("Message not found", 404));
  if (message.system)
    return next(new ErrorHandler("System messages cannot be edited", 400));
  if (message.deleted)
    return next(new ErrorHandler("Deleted messages cannot be edited", 400));
  if (message.sender?.toString() !== req.user.toString())
    return next(new ErrorHandler("You can edit only your own messages", 403));
  if (message.attachments?.length)
    return next(new ErrorHandler("Attachment messages cannot be edited", 400));

  const editWindowMs = 10 * 60 * 1000;
  if (Date.now() - new Date(message.createdAt).getTime() > editWindowMs)
    return next(new ErrorHandler("Messages can be edited for only 10 minutes", 400));

  const chat = await Chat.findById(message.chat);
  if (!chat) return next(new ErrorHandler("Chat not found", 404));
  if (!chat.members.some((member) => member.toString() === req.user.toString()))
    return next(new ErrorHandler("You are not allowed to edit this message", 403));

  const mentionIds = mentions.filter((mentionId) =>
    Types.ObjectId.isValid(mentionId)
  );
  const validMentionedUsers = await User.find({
    $and: [{ _id: { $in: mentionIds } }, { _id: { $ne: req.user } }],
  }).select("name");
  const chatMemberIds = chat.members.map((member) => member.toString());
  const mentionSnapshots = validMentionedUsers
    .filter((mentionedUser) => chatMemberIds.includes(mentionedUser._id.toString()))
    .map((mentionedUser) => ({
      user: mentionedUser._id,
      name: mentionedUser.name,
    }));

  message.content = content;
  message.mentions = mentionSnapshots;
  message.edited = true;
  message.editedAt = new Date();
  await message.save();

  const editedMessage = {
    _id: message._id.toString(),
    content: message.content,
    mentions: message.mentions,
    edited: message.edited,
    editedAt: message.editedAt,
  };

  emitEvent(req, MESSAGE_EDITED, chat.members, {
    chatId: chat._id.toString(),
    message: editedMessage,
  });

  return res.status(200).json({
    success: true,
    message: "Message edited",
    editedMessage,
  });
});

const getChatDetails = TryCatch(async (req, res, next) => {
  if (req.query.populate === "true") {
    const chat = await Chat.findById(req.params.id)
      .populate("members", "name avatar")
      .populate("creator", "name avatar")
      .populate("groupAdmins", "name avatar")
      .lean();

    if (!chat) return next(new ErrorHandler("Chat not found", 404));

    chat.members = chat.members.map(({ _id, name, avatar }) => ({
      _id,
      name,
      avatar: getLocalStorageFileUrl(avatar),
    }));
    if (chat.creator) {
      chat.creator = {
        _id: chat.creator._id,
        name: chat.creator.name,
        avatar: getLocalStorageFileUrl(chat.creator.avatar),
      };
    }
    chat.groupAdmins = (chat.groupAdmins || []).map(({ _id, name, avatar }) => ({
      _id,
      name,
      avatar: getLocalStorageFileUrl(avatar),
    }));
    chat.currentUserRole = hasGroupAdminRights(chat, req.user)
      ? chat.creator?._id?.toString() === req.user.toString()
        ? "creator"
        : "group-admin"
      : "member";
    chat.canManageGroup = chat.currentUserRole !== "member";

    return res.status(200).json({
      success: true,
      chat,
    });
  } else {
    const chat = await Chat.findById(req.params.id);
    if (!chat) return next(new ErrorHandler("Chat not found", 404));

    return res.status(200).json({
      success: true,
      chat,
    });
  }
});

const renameGroup = TryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const { name } = req.body;

  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));

  if (!hasGroupAdminRights(chat, req.user))
    return next(
      new ErrorHandler("You are not allowed to rename the group", 403)
    );

  chat.name = name;

  await chat.save();

  emitEvent(req, REFETCH_CHATS, chat.members);

  return res.status(200).json({
    success: true,
    message: "Group renamed successfully",
  });
});

const deleteChat = TryCatch(async (req, res, next) => {
  const chatId = req.params.id;

  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  const members = chat.members;

  if (chat.groupChat && !hasGroupAdminRights(chat, req.user))
    return next(
      new ErrorHandler("You are not allowed to delete the group", 403)
    );

  if (!chat.groupChat && !chat.members.includes(req.user.toString())) {
    return next(
      new ErrorHandler("You are not allowed to delete the chat", 403)
    );
  }

  //   Delete all messages and locally stored attachment files.

  const messagesWithAttachments = await Message.find({
    chat: chatId,
    attachments: { $exists: true, $ne: [] },
  });

  const attachments = [];

  messagesWithAttachments.forEach((message) =>
    message.attachments.forEach((attachment) => attachments.push(attachment))
  );

  await Promise.all([
    deleteFilesFromLocalStorage(attachments),
    chat.deleteOne(),
    Message.deleteMany({ chat: chatId }),
  ]);

  emitEvent(req, REFETCH_CHATS, members);

  return res.status(200).json({
    success: true,
    message: "Chat deleted successfully",
  });
});

const getMessages = TryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const { page = 1 } = req.query;

  const skip = (page - 1) * messagesPerPage;

  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.members.includes(req.user.toString()))
    return next(
      new ErrorHandler("You are not allowed to access this chat", 403)
    );

  const [messages, totalMessagesCount] = await Promise.all([
    Message.find({ chat: chatId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(messagesPerPage)
      .populate("sender", "name")
      .lean(),
    Message.countDocuments({ chat: chatId }),
  ]);

  const totalPages = Math.ceil(totalMessagesCount / messagesPerPage) || 0;

  return res.status(200).json({
    success: true,
    messages: messages.reverse().map((message) => ({
      ...message,
      attachments: normalizeLocalStorageAttachments(message.attachments || []),
    })),
    totalPages,
  });
});

const searchMessages = TryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const query = (req.query.q || "").toString().trim();
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
  const skip = (page - 1) * limit;

  if (!query) {
    return res.status(200).json({
      success: true,
      results: [],
      page,
      totalPages: 0,
      totalResults: 0,
    });
  }

  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.members.includes(req.user.toString()))
    return next(
      new ErrorHandler("You are not allowed to access this chat", 403)
    );

  const contentFilter = {
    chat: chatId,
    deleted: { $ne: true },
    system: { $ne: true },
    content: { $regex: escapeRegex(query), $options: "i" },
  };

  const [matches, totalResults] = await Promise.all([
    Message.find(contentFilter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("sender", "name")
      .lean(),
    Message.countDocuments(contentFilter),
  ]);

  const pageCounts = await Promise.all(
    matches.map((message) =>
      Message.countDocuments({
        chat: chatId,
        createdAt: { $gt: message.createdAt },
      })
    )
  );

  const results = matches.map((message, index) => {
    const preview = stripHtml(message.content || "");

    return {
      _id: message._id,
      content: message.content,
      preview,
      sender: message.sender
        ? {
            _id: message.sender._id,
            name: message.sender.name,
          }
        : {
            _id: null,
            name: "Unknown",
          },
      createdAt: message.createdAt,
      chat: message.chat,
      messagePage: Math.floor(pageCounts[index] / messagesPerPage) + 1,
    };
  });

  return res.status(200).json({
    success: true,
    results,
    page,
    totalPages: Math.ceil(totalResults / limit) || 0,
    totalResults,
  });
});

const forwardMessage = TryCatch(async (req, res, next) => {
  const { messageId, chatIds } = req.body;

  const uniqueChatIds = [...new Set(chatIds.map((id) => id.toString()))];

  const sourceMessage = await Message.findById(messageId).lean();
  if (!sourceMessage) return next(new ErrorHandler("Message not found", 404));
  if (sourceMessage.system)
    return next(new ErrorHandler("System messages cannot be forwarded", 400));

  const sourceChat = await Chat.findById(sourceMessage.chat);
  if (!sourceChat) return next(new ErrorHandler("Source chat not found", 404));
  if (
    !sourceChat.members.some(
      (member) => member.toString() === req.user.toString()
    )
  )
    return next(new ErrorHandler("You are not allowed to forward this message", 403));

  const sourceAttachments = normalizeLocalStorageAttachments(
    sourceMessage.attachments || []
  );

  const [targetChats, me] = await Promise.all([
    Chat.find({
      _id: { $in: uniqueChatIds },
      members: req.user,
    }),
    User.findById(req.user, "name"),
  ]);

  if (!targetChats.length)
    return next(new ErrorHandler("Please select at least one valid chat", 400));

  const forwardedMessages = await Promise.all(
    targetChats.map((chat) =>
      Message.create({
        content: sourceMessage.deleted
          ? "This message was deleted."
          : sourceMessage.content,
        attachments: sourceMessage.deleted
          ? []
          : sourceAttachments.map((attachment) => ({
              public_id: "",
              url: attachment.url,
              original_name: attachment.original_name,
              extension: attachment.extension,
              mimetype: attachment.mimetype,
              bytes: attachment.bytes,
              resource_type: attachment.resource_type,
              file_type: attachment.file_type,
            })),
        sender: req.user,
        chat: chat._id,
        forwarded: true,
      })
    )
  );

  targetChats.forEach((chat, index) => {
    const createdMessage = forwardedMessages[index];
    const messageForRealTime = {
      _id: createdMessage._id,
      content: createdMessage.content,
      attachments: createdMessage.attachments,
      sender: {
        _id: me._id,
        name: me.name,
      },
      chat: chat._id,
      forwarded: true,
      createdAt: createdMessage.createdAt,
    };

    emitEvent(req, NEW_MESSAGE, chat.members, {
      chatId: chat._id,
      message: messageForRealTime,
    });
    emitEvent(req, NEW_MESSAGE_ALERT, chat.members, { chatId: chat._id });
  });

  return res.status(200).json({
    success: true,
    message: `Forwarded to ${targetChats.length} chat${
      targetChats.length > 1 ? "s" : ""
    }`,
  });
});

const deleteMessageForGroup = TryCatch(async (req, res, next) => {
  const messageId = req.params.id;

  const message = await Message.findById(messageId);
  if (!message) return next(new ErrorHandler("Message not found", 404));
  if (message.system)
    return next(new ErrorHandler("System messages cannot be deleted", 400));

  const chat = await Chat.findById(message.chat);
  if (!chat) return next(new ErrorHandler("Chat not found", 404));
  if (!chat.groupChat)
    return next(new ErrorHandler("Only group messages can be deleted here", 400));
  if (!hasGroupAdminRights(chat, req.user))
    return next(new ErrorHandler("Only group admins can delete messages", 403));

  message.content = "This message was deleted.";
  message.attachments = [];
  message.mentions = [];
  message.deleted = true;
  message.deletedBy = req.user;
  message.deletedAt = new Date();
  await message.save();

  emitEvent(req, MESSAGE_DELETED, chat.members, {
    chatId: chat._id,
    messageId: message._id,
  });

  return res.status(200).json({
    success: true,
    message: "Message deleted",
  });
});

export {
  newGroupChat,
  getMyChats,
  getMyGroups,
  addMembers,
  removeMember,
  leaveGroup,
  sendAttachments,
  getChatDetails,
  renameGroup,
  deleteChat,
  deleteMessageForGroup,
  editMessage,
  forwardMessage,
  getMessages,
  searchMessages,
};
