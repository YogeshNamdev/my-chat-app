import jwt from "jsonwebtoken";
import { TryCatch } from "../middlewares/error.js";
import { Chat } from "../models/chat.js";
import { Message } from "../models/message.js";
import { User } from "../models/user.js";
import { AdminSetting } from "../models/adminSetting.js";
import { Announcement } from "../models/announcement.js";
import { ErrorHandler } from "../utils/utility.js";
import {
  cookieOptions,
  emitEvent,
  getLocalStorageFileUrl,
  normalizeLocalStorageAttachments,
  SESSION_EXPIRES_IN,
} from "../utils/features.js";
import { decryptPassword, encryptPassword } from "../utils/passwordVault.js";
import { adminSecretKey, userSocketIDs } from "../constants/runtime.js";
import {
  NEW_ANNOUNCEMENT,
  NEW_MESSAGE,
  NEW_MESSAGE_ALERT,
  REFETCH_CHATS,
} from "../constants/events.js";
import { hasGroupAdminRights } from "../lib/helper.js";

const defaultAdminSettings = {
  modules: {
    reportsVisible: true,
    announcementsVisible: true,
  },
  media: {
    cloudinaryVisible: true,
  },
};

const getResolvedAdminSettings = async () => {
  const settings = await AdminSetting.findOne({ key: "global" }).lean();

  return {
    modules: {
      ...defaultAdminSettings.modules,
      ...(settings?.modules || {}),
    },
    media: {
      ...defaultAdminSettings.media,
      ...(settings?.media || {}),
    },
  };
};

const createAdminSystemMessage = async (req, chatId, members, content) => {
  const message = await Message.create({
    content,
    chat: chatId,
    system: true,
  });

  emitEvent(req, NEW_MESSAGE, members, {
    chatId,
    message: {
      _id: message._id,
      content,
      chat: chatId,
      system: true,
      createdAt: message.createdAt,
    },
  });

  emitEvent(req, NEW_MESSAGE_ALERT, members, { chatId });
};

const adminLogin = TryCatch(async (req, res, next) => {
  const { secretKey } = req.body;
  const isMatched = secretKey === adminSecretKey;


  if (!isMatched) return next(new ErrorHandler("Invalid Admin Key", 401));

  const token = jwt.sign({ secretKey }, process.env.JWT_SECRET, {
    expiresIn: SESSION_EXPIRES_IN,
  });
  const settings = await getResolvedAdminSettings();

  return res
    .status(200)
    .cookie("chattu-admin-token", token, cookieOptions)
    .json({
      success: true,
      message: "Authenticated Successfully, Welcome BOSS",
      settings,
    });
});

const adminLogout = TryCatch(async (req, res, next) => {
  return res
    .status(200)
    .cookie("chattu-admin-token", "", {
      ...cookieOptions,
      maxAge: 0,
    })
    .json({
      success: true,
      message: "Logged Out Successfully",
    });
});

const getAdminData = TryCatch(async (req, res, next) => {
  const settings = await getResolvedAdminSettings();

  return res.status(200).json({
    admin: true,
    settings,
  });
});

const getAdminSettings = TryCatch(async (req, res) => {
  const settings = await getResolvedAdminSettings();

  return res.status(200).json({
    success: true,
    settings,
  });
});

const getPublicSettings = TryCatch(async (req, res) => {
  const settings = await getResolvedAdminSettings();

  return res.status(200).json({
    success: true,
    settings: {
      media: settings.media,
    },
  });
});

const updateAdminSettings = TryCatch(async (req, res) => {
  const { modules = {}, media = {} } = req.body;

  const update = {};
  if (typeof modules.reportsVisible === "boolean") {
    update["modules.reportsVisible"] = modules.reportsVisible;
  }
  if (typeof modules.announcementsVisible === "boolean") {
    update["modules.announcementsVisible"] = modules.announcementsVisible;
  }
  if (typeof media.cloudinaryVisible === "boolean") {
    update["media.cloudinaryVisible"] = media.cloudinaryVisible;
  }

  const settings = await AdminSetting.findOneAndUpdate(
    { key: "global" },
    { $set: update },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  ).lean();

  return res.status(200).json({
    success: true,
    message: "Admin settings updated",
    settings: {
      modules: {
        ...defaultAdminSettings.modules,
        ...(settings?.modules || {}),
      },
      media: {
        ...defaultAdminSettings.media,
        ...(settings?.media || {}),
      },
    },
  });
});

const getPublicAnnouncements = TryCatch(async (req, res) => {
  const settings = await getResolvedAdminSettings();

  if (settings.modules.announcementsVisible !== true) {
    return res.status(200).json({
      success: true,
      enabled: false,
      announcements: [],
    });
  }

  const announcements = await Announcement.find({ visible: true })
    .sort({ pinned: -1, priority: -1, updatedAt: -1 })
    .limit(12)
    .lean();

  return res.status(200).json({
    success: true,
    enabled: true,
    announcements,
  });
});

const markAnnouncementDelivered = async (announcementId, userIds = []) => {
  const uniqueUserIds = [...new Set(userIds.map((userId) => userId.toString()))];
  if (!uniqueUserIds.length) return;

  const announcement = await Announcement.findById(announcementId).select(
    "deliveredTo"
  );
  if (!announcement) return;

  const existingDeliveredIds = new Set(
    (announcement.deliveredTo || []).map((item) => item.user.toString())
  );
  const now = new Date();
  const deliveryEntries = uniqueUserIds
    .filter((userId) => !existingDeliveredIds.has(userId))
    .map((userId) => ({ user: userId, at: now }));

  if (!deliveryEntries.length) return;

  announcement.deliveredTo.push(...deliveryEntries);
  await announcement.save();
};

const getAnnouncementsByAdmin = TryCatch(async (req, res) => {
  const [announcements, users] = await Promise.all([
    Announcement.find({})
    .sort({ pinned: -1, priority: -1, updatedAt: -1 })
      .populate("deliveredTo.user", "name username employeeId")
      .populate("readBy.user", "name username employeeId")
      .lean(),
    User.find({ active: true }).select("name username employeeId").lean(),
  ]);

  const transformedAnnouncements = announcements.map((announcement) => {
    const readUserIds = new Set(
      (announcement.readBy || []).map((item) =>
        (item.user?._id || item.user).toString()
      )
    );

    return {
      ...announcement,
      deliveryStatus: {
        deliveredCount: announcement.deliveredTo?.length || 0,
        readCount: announcement.readBy?.length || 0,
        unreadCount: users.filter((user) => !readUserIds.has(user._id.toString()))
          .length,
        deliveredTo: (announcement.deliveredTo || []).map((item) => ({
          user: item.user,
          deliveredAt: item.at,
        })),
        readBy: (announcement.readBy || []).map((item) => ({
          user: item.user,
          readAt: item.at,
        })),
        unreadUsers: users.filter(
          (user) => !readUserIds.has(user._id.toString())
        ),
      },
    };
  });

  return res.status(200).json({
    success: true,
    announcements: transformedAnnouncements,
  });
});

const createAnnouncementByAdmin = TryCatch(async (req, res) => {
  const { title, body, category, visible, pinned, priority } = req.body;

  const announcement = await Announcement.create({
    title,
    body,
    category,
    visible,
    pinned,
    priority,
  });

  const settings = await getResolvedAdminSettings();
  if (announcement.visible && settings.modules.announcementsVisible === true) {
    await markAnnouncementDelivered(announcement._id, Array.from(userSocketIDs.keys()));
    req.app.get("io").emit(NEW_ANNOUNCEMENT, announcement);
  }

  return res.status(201).json({
    success: true,
    message: "Announcement created",
    announcement,
  });
});

const updateAnnouncementByAdmin = TryCatch(async (req, res, next) => {
  const { title, body, category, visible, pinned, priority } = req.body;

  const announcement = await Announcement.findByIdAndUpdate(
    req.params.id,
    { title, body, category, visible, pinned, priority },
    { new: true, runValidators: true }
  );

  if (!announcement) return next(new ErrorHandler("Announcement not found", 404));

  return res.status(200).json({
    success: true,
    message: "Announcement updated",
    announcement,
  });
});

const deleteAnnouncementByAdmin = TryCatch(async (req, res, next) => {
  const announcement = await Announcement.findByIdAndDelete(req.params.id);

  if (!announcement) return next(new ErrorHandler("Announcement not found", 404));

  return res.status(200).json({
    success: true,
    message: "Announcement deleted",
  });
});

const allUsers = TryCatch(async (req, res) => {
  const users = await User.find({});

  const transformedUsers = await Promise.all(
    users.map(async ({ name, username, employeeId, avatar, _id, permissions, role, bio, active, createdByAdmin }) => {
      const [groups, friends] = await Promise.all([
        Chat.countDocuments({ groupChat: true, members: _id }),
        Chat.countDocuments({ groupChat: false, members: _id }),
      ]);

      return {
        name,
        username,
        employeeId,
        bio,
        role,
        active,
        createdByAdmin,
        permissions,
        avatar: getLocalStorageFileUrl(avatar),
        _id,
        groups,
        friends,
      };
    })
  );

  return res.status(200).json({
    status: "success",
    users: transformedUsers,
  });
});

const createUserByAdmin = TryCatch(async (req, res, next) => {
  const {
    name,
    username,
    employeeId,
    password,
    bio = "Available",
    role = "user",
    permissions = {},
  } = req.body;

  const normalizedEmployeeId = employeeId.trim();
  const existingUser = await User.findOne({
    $or: [{ employeeId: normalizedEmployeeId }, { username }],
  });
  if (existingUser) return next(new ErrorHandler("User already exists", 409));

  const user = await User.create({
    name,
    username,
    employeeId: normalizedEmployeeId,
    password,
    encryptedPassword: encryptPassword(password),
    bio,
    role,
    permissions: {
      createGroup: permissions.createGroup === true,
    },
    active: true,
    createdByAdmin: true,
    avatar: {
      public_id: "admin-created-default-avatar",
      url: "https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg",
    },
  });

  return res.status(201).json({
    success: true,
    message: "User created by admin",
    user,
  });
});

const getUserDetailsByAdmin = TryCatch(async (req, res, next) => {
  const user = await User.findById(req.params.id).select("+encryptedPassword");

  if (!user) return next(new ErrorHandler("User not found", 404));

  let password = null;
  try {
    password = decryptPassword(user.encryptedPassword);
  } catch {
    password = null;
  }

  return res.status(200).json({
    success: true,
    user: {
      _id: user._id,
      name: user.name,
      username: user.username,
      employeeId: user.employeeId,
      bio: user.bio,
      role: user.role,
      active: user.active,
      permissions: user.permissions,
      createdByAdmin: user.createdByAdmin,
      avatar: getLocalStorageFileUrl(user.avatar),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      password,
      passwordReadable: Boolean(password),
    },
  });
});

const updateUserStatus = TryCatch(async (req, res, next) => {
  const { active } = req.body;

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { active },
    { new: true, runValidators: true }
  ).select("name username active");

  if (!user) return next(new ErrorHandler("User not found", 404));

  return res.status(200).json({
    success: true,
    message: active ? "User activated" : "User deactivated",
    user,
  });
});

const updateUserPassword = TryCatch(async (req, res, next) => {
  const { password } = req.body;

  const user = await User.findById(req.params.id).select("+password +encryptedPassword");
  if (!user) return next(new ErrorHandler("User not found", 404));

  user.password = password;
  user.encryptedPassword = encryptPassword(password);
  await user.save();

  return res.status(200).json({
    success: true,
    message: "Password updated successfully",
  });
});

const updateUserPermissions = TryCatch(async (req, res, next) => {
  const { id } = req.params;
  const { permissions = {}, role } = req.body;

  const update = {};
  if (typeof role === "string") update.role = role;
  if (typeof permissions.createGroup === "boolean") {
    update["permissions.createGroup"] = permissions.createGroup;
  }

  const user = await User.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  }).select("name username permissions role");

  if (!user) return next(new ErrorHandler("User not found", 404));

  return res.status(200).json({
    success: true,
    message: "Permissions updated successfully",
    user,
  });
});

const allChats = TryCatch(async (req, res) => {
  const chats = await Chat.find({})
    .populate("members", "name avatar")
    .populate("creator", "name avatar")
    .populate("groupAdmins", "name avatar");

  const transformedChats = await Promise.all(
    chats.map(async ({ members, _id, groupChat, name, creator, groupAdmins = [] }) => {
      const totalMessages = await Message.countDocuments({ chat: _id });

      return {
        _id,
        groupChat,
        name,
        avatar: members
          .slice(0, 3)
          .map((member) => getLocalStorageFileUrl(member.avatar)),
        members: members.map(({ _id, name, avatar }) => ({
          _id,
          name,
          avatar: getLocalStorageFileUrl(avatar),
        })),
        creator: {
          _id: creator?._id || "",
          name: creator?.name || "None",
          avatar: getLocalStorageFileUrl(creator?.avatar),
        },
        groupAdmins: groupAdmins.map(({ _id, name, avatar }) => ({
          _id,
          name,
          avatar: getLocalStorageFileUrl(avatar),
        })),
        totalMembers: members.length,
        totalMessages,
      };
    })
  );

  return res.status(200).json({
    status: "success",
    chats: transformedChats,
  });
});

const updateGroupMembersByAdmin = TryCatch(async (req, res, next) => {
  const { id: chatId } = req.params;
  const { userId, action } = req.body;

  if (!["add", "remove"].includes(action)) {
    return next(new ErrorHandler("Action must be add or remove", 400));
  }

  const [chat, targetUser] = await Promise.all([
    Chat.findById(chatId),
    User.findById(userId, "name"),
  ]);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));
  if (!targetUser) return next(new ErrorHandler("User not found", 404));
  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));

  const memberIds = chat.members.map((member) => member.toString());
  const isMember = memberIds.includes(userId.toString());
  const notificationMembers = Array.from(new Set([...memberIds, userId.toString()]));

  if (action === "add") {
    if (isMember) return next(new ErrorHandler("User is already in group", 400));

    chat.members.push(userId);
    chat.groupAdmins = (chat.groupAdmins || []).filter(
      (admin) => admin.toString() !== userId.toString()
    );
    await chat.save();

    await createAdminSystemMessage(
      req,
      chatId,
      chat.members,
      `${targetUser.name} has been added by Admin`
    );

    emitEvent(req, REFETCH_CHATS, chat.members);

    return res.status(200).json({
      success: true,
      message: "Member added by admin",
    });
  }

  if (!isMember) return next(new ErrorHandler("User is not in group", 400));
  if (chat.members.length <= 3)
    return next(
      new ErrorHandler("Group must have at least 3 members after removal", 400)
    );

  chat.members = chat.members.filter(
    (member) => member.toString() !== userId.toString()
  );
  chat.groupAdmins = (chat.groupAdmins || []).filter(
    (admin) => admin.toString() !== userId.toString()
  );

  if (chat.creator?.toString() === userId.toString()) {
    chat.creator = chat.members[0];
  }

  await chat.save();

  await createAdminSystemMessage(
    req,
    chatId,
    notificationMembers,
    `${targetUser.name} has been removed by Admin`
  );

  emitEvent(req, REFETCH_CHATS, notificationMembers);

  return res.status(200).json({
    success: true,
    message: "Member removed by admin",
  });
});

const updateGroupAdminsByAdmin = TryCatch(async (req, res, next) => {
  const { id: chatId } = req.params;
  const { userId, action } = req.body;

  if (!["grant", "revoke"].includes(action)) {
    return next(new ErrorHandler("Action must be grant or revoke", 400));
  }

  const [chat, targetUser] = await Promise.all([
    Chat.findById(chatId),
    User.findById(userId, "name"),
  ]);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));
  if (!targetUser) return next(new ErrorHandler("User not found", 404));
  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));

  const memberIds = chat.members.map((member) => member.toString());
  if (!memberIds.includes(userId.toString())) {
    return next(new ErrorHandler("Group admin must be a group member", 400));
  }

  if (chat.creator?.toString() === userId.toString()) {
    return next(new ErrorHandler("Group creator already has admin rights", 400));
  }

  const adminIds = (chat.groupAdmins || []).map((admin) => admin.toString());
  const alreadyAdmin = hasGroupAdminRights(chat, userId);

  if (action === "grant") {
    if (alreadyAdmin) {
      return next(new ErrorHandler("User is already a group admin", 400));
    }

    chat.groupAdmins = [...adminIds, userId];
    await chat.save();

    await createAdminSystemMessage(
      req,
      chatId,
      chat.members,
      `${targetUser.name} has been assigned group admin rights by Admin`
    );

    emitEvent(req, REFETCH_CHATS, chat.members);

    return res.status(200).json({
      success: true,
      message: "Group admin rights granted",
    });
  }

  if (!adminIds.includes(userId.toString())) {
    return next(new ErrorHandler("User is not an assigned group admin", 400));
  }

  chat.groupAdmins = chat.groupAdmins.filter(
    (admin) => admin.toString() !== userId.toString()
  );
  await chat.save();

  await createAdminSystemMessage(
    req,
    chatId,
    chat.members,
    `${targetUser.name}'s group admin rights have been revoked by Admin`
  );

  emitEvent(req, REFETCH_CHATS, chat.members);

  return res.status(200).json({
    success: true,
    message: "Group admin rights revoked",
  });
});

const allMessages = TryCatch(async (req, res) => {
  const messages = await Message.find({})
    .populate("sender", "name avatar")
    .populate("chat", "groupChat");

  const transformedMessages = messages.map(
    ({ content, attachments, _id, sender, createdAt, chat, deleted, mentions }) => ({
      _id,
      attachments: normalizeLocalStorageAttachments(attachments || []),
      content,
      deleted,
      mentions,
      createdAt,
      chat: chat._id,
      groupChat: chat.groupChat,
      sender: {
        _id: sender?._id || "",
        name: sender?.name || "System",
        avatar: getLocalStorageFileUrl(sender?.avatar),
      },
    })
  );

  return res.status(200).json({
    success: true,
    messages: transformedMessages,
  });
});

const getReports = TryCatch(async (req, res, next) => {
  const settings = await getResolvedAdminSettings();
  if (!settings.modules.reportsVisible) {
    return next(new ErrorHandler("Reports module is disabled", 403));
  }

  const {
    chatId,
    userId,
    groupOnly,
    startDate,
    endDate,
    taggedUserId,
  } = req.query;

  const filter = {};
  if (chatId) filter.chat = chatId;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  if (userId) {
    filter.$or = [
      { sender: userId },
      { "mentions.user": userId },
    ];
  }

  if (taggedUserId) {
    filter["mentions.user"] = taggedUserId;
  }

  const messages = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(1000)
    .populate("sender", "name username employeeId")
    .populate("mentions.user", "name username employeeId")
    .populate({
      path: "chat",
      select: "name groupChat members",
      populate: {
        path: "members",
        select: "name username employeeId",
      },
    })
    .lean();

  const filteredMessages = messages.filter((message) => {
    if (groupOnly === "true") return message.chat?.groupChat === true;
    if (groupOnly === "false") return message.chat?.groupChat === false;
    return true;
  });

  const reports = filteredMessages.map((message) => {
    const chatMembers = message.chat?.members || [];
    const receiverMembers = message.chat?.groupChat
      ? chatMembers.filter(
          (member) => member._id.toString() !== message.sender?._id?.toString()
        )
      : chatMembers.filter(
          (member) => member._id.toString() !== message.sender?._id?.toString()
        );
    const mentions = message.mentions || [];

    return {
      _id: message._id,
      activityType: message.system
        ? "System"
        : mentions.length
        ? "Message with tag"
        : "Message",
      chat: {
        _id: message.chat?._id || "",
        name: message.chat?.name || "Unknown chat",
        groupChat: Boolean(message.chat?.groupChat),
      },
      sender: {
        _id: message.sender?._id || "",
        name: message.sender?.name || "System",
        username: message.sender?.username || "",
        employeeId: message.sender?.employeeId || "",
      },
      receivers: receiverMembers.map((member) => ({
        _id: member._id,
        name: member.name,
        username: member.username,
        employeeId: member.employeeId,
      })),
      taggedUsers: mentions.map((mention) => ({
        _id: mention.user?._id || mention.user,
        name: mention.user?.name || mention.name,
        username: mention.user?.username || "",
        employeeId: mention.user?.employeeId || "",
      })),
      content: message.deleted ? "This message was deleted." : message.content,
      attachmentsCount: message.attachments?.length || 0,
      forwarded: Boolean(message.forwarded),
      repliedTo: message.replyTo
        ? {
            message: message.replyTo.message,
            sender: message.replyTo.sender?.name || "",
            content: message.replyTo.content || "",
          }
        : null,
      deleted: Boolean(message.deleted),
      system: Boolean(message.system),
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
    };
  });

  return res.status(200).json({
    success: true,
    count: reports.length,
    reports,
  });
});

const getDashboardStats = TryCatch(async (req, res) => {
  const [groupsCount, usersCount, messagesCount, totalChatsCount] =
    await Promise.all([
      Chat.countDocuments({ groupChat: true }),
      User.countDocuments(),
      Message.countDocuments(),
      Chat.countDocuments(),
    ]);

  const today = new Date();

  const last7Days = new Date();
  last7Days.setDate(last7Days.getDate() - 7);

  const last7DaysMessages = await Message.find({
    createdAt: {
      $gte: last7Days,
      $lte: today,
    },
  }).select("createdAt");

  const messages = new Array(7).fill(0);
  const dayInMiliseconds = 1000 * 60 * 60 * 24;

  last7DaysMessages.forEach((message) => {
    const indexApprox =
      (today.getTime() - message.createdAt.getTime()) / dayInMiliseconds;
    const index = Math.floor(indexApprox);

    messages[6 - index]++;
  });

  const stats = {
    groupsCount,
    usersCount,
    messagesCount,
    totalChatsCount,
    messagesChart: messages,
  };

  return res.status(200).json({
    success: true,
    stats,
  });
});

export {
  createAnnouncementByAdmin,
  createUserByAdmin,
  deleteAnnouncementByAdmin,
  getAnnouncementsByAdmin,
  getUserDetailsByAdmin,
  allUsers,
  allChats,
  allMessages,
  getDashboardStats,
  adminLogin,
  adminLogout,
  getAdminData,
  getAdminSettings,
  getPublicAnnouncements,
  getPublicSettings,
  getReports,
  updateAnnouncementByAdmin,
  updateAdminSettings,
  updateGroupAdminsByAdmin,
  updateGroupMembersByAdmin,
  updateUserPermissions,
  updateUserPassword,
  updateUserStatus,
};
