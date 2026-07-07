import { compare } from "bcrypt";
import { NEW_REQUEST, REFETCH_CHATS } from "../constants/events.js";
import { getOtherMember } from "../lib/helper.js";
import { TryCatch } from "../middlewares/error.js";
import { Chat } from "../models/chat.js";
import { Request } from "../models/request.js";
import { User } from "../models/user.js";
import { PredefinedUserId } from "../models/predefinedUserId.js";
import { Announcement } from "../models/announcement.js";
import {
  cookieOptions,
  deleteFilesFromLocalStorage,
  emitEvent,
  getLocalStorageFileUrl,
  sendToken,
  uploadAvatarsToLocalStorage,
} from "../utils/features.js";
import { encryptPassword } from "../utils/passwordVault.js";
import { ErrorHandler } from "../utils/utility.js";

const defaultPredefinedIds = (process.env.PREDEFINED_USER_IDS || "1212,14752,514151")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

const isAllowedPredefinedId = async (employeeId) => {
  const predefinedId = await PredefinedUserId.findOne({
    employeeId,
    active: true,
  });

  return Boolean(predefinedId || defaultPredefinedIds.includes(employeeId));
};

const serializeUserWithAvatar = (user) => {
  const plainUser = typeof user.toObject === "function" ? user.toObject() : user;

  return {
    ...plainUser,
    avatar: {
      ...(plainUser.avatar || {}),
      url: getLocalStorageFileUrl(plainUser.avatar),
    },
  };
};

// Create a new user and save it to the database and save token in cookie
const newUser = TryCatch(async (req, res, next) => {
  const { name, username, employeeId, password, bio } = req.body;

  const file = req.file;

  if (!file) return next(new ErrorHandler("Please Upload Avatar"));

  const normalizedEmployeeId = employeeId.trim();
  const allowedId = await isAllowedPredefinedId(normalizedEmployeeId);
  if (!allowedId)
    return next(new ErrorHandler("This ID is not allowed for registration", 403));

  const existingUser = await User.findOne({
    $or: [{ employeeId: normalizedEmployeeId }, { username }],
  });
  if (existingUser) return next(new ErrorHandler("User already exists", 409));

  const result = await uploadAvatarsToLocalStorage([file]);

  const avatar = {
    public_id: result[0].public_id,
    url: result[0].url,
  };

  const user = await User.create({
    name,
    bio,
    username,
    employeeId: normalizedEmployeeId,
    password,
    encryptedPassword: encryptPassword(password),
    avatar,
  });

  sendToken(res, user, 201, "User created");
});

// Login user and save token in cookie
const login = TryCatch(async (req, res, next) => {
  const { username, password } = req.body;

  const user = await User.findOne({ username }).select("+password");

  if (!user) return next(new ErrorHandler("Invalid Username or Password", 404));
  if (!user.active)
    return next(new ErrorHandler("This user is deactivated", 403));

  const isMatch = await compare(password, user.password);

  if (!isMatch)
    return next(new ErrorHandler("Invalid Username or Password", 404));

  sendToken(res, user, 200, `Welcome Back, ${user.name}`);
});

const getMyProfile = TryCatch(async (req, res, next) => {
  const user = await User.findById(req.user);

  if (!user) return next(new ErrorHandler("User not found", 404));

  res.status(200).json({
    success: true,
    user: serializeUserWithAvatar(user),
  });
});

const updateMyProfile = TryCatch(async (req, res, next) => {
  const { name, bio } = req.body;

  const update = {};
  if (typeof name === "string" && name.trim()) update.name = name.trim();
  if (typeof bio === "string") update.bio = bio.trim() || "Available";

  const existingUser = await User.findById(req.user);
  if (!existingUser) return next(new ErrorHandler("User not found", 404));

  if (req.file) {
    const [avatar] = await uploadAvatarsToLocalStorage([req.file]);
    update.avatar = {
      public_id: avatar.public_id,
      url: getLocalStorageFileUrl(avatar),
    };
  }

  const user = await User.findByIdAndUpdate(req.user, update, {
    new: true,
    runValidators: true,
  });

  if (req.file && existingUser.avatar?.public_id) {
    await deleteFilesFromLocalStorage([existingUser.avatar.public_id]);
  }

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    user: serializeUserWithAvatar(user),
  });
});

const getUserProfile = TryCatch(async (req, res, next) => {
  const user = await User.findById(req.params.id).select(
    "name username bio avatar createdAt"
  );

  if (!user) return next(new ErrorHandler("User not found", 404));

  res.status(200).json({
    success: true,
    user: serializeUserWithAvatar(user),
  });
});

const logout = TryCatch(async (req, res) => {
  return res
    .status(200)
    .cookie("chattu-token", "", { ...cookieOptions, maxAge: 0 })
    .json({
      success: true,
      message: "Logged out successfully",
    });
});

const searchUser = TryCatch(async (req, res) => {
  const { name = "" } = req.query;

  // Finding All my chats
  const myChats = await Chat.find({ groupChat: false, members: req.user });

  //  extracting All Users from my chats means friends or people I have chatted with
  const allUsersFromMyChats = myChats.flatMap((chat) => chat.members);

  // Finding all users except me and my friends
  const allUsersExceptMeAndFriends = await User.find({
    _id: { $nin: [...allUsersFromMyChats, req.user] },
    name: { $regex: name, $options: "i" },
  });

  // Modifying the response
  const users = allUsersExceptMeAndFriends.map(({ _id, name, avatar }) => ({
    _id,
    name,
    avatar: getLocalStorageFileUrl(avatar),
  }));

  return res.status(200).json({
    success: true,
    users,
  });
});

const sendFriendRequest = TryCatch(async (req, res, next) => {
  const { userId } = req.body;

  const request = await Request.findOne({
    $or: [
      { sender: req.user, receiver: userId },
      { sender: userId, receiver: req.user },
    ],
  });

  if (request) return next(new ErrorHandler("Request already sent", 400));

  const createdRequest = await Request.create({
    sender: req.user,
    receiver: userId,
  });

  const sender = await User.findById(req.user, "name avatar");
  const notificationCount = await Request.countDocuments({ receiver: userId });

  emitEvent(req, NEW_REQUEST, [userId], {
    request: {
      _id: createdRequest._id,
      sender: {
        _id: sender._id,
        name: sender.name,
        avatar: getLocalStorageFileUrl(sender.avatar),
      },
    },
    count: notificationCount,
  });

  return res.status(200).json({
    success: true,
    message: "Friend Request Sent",
  });
});

const acceptFriendRequest = TryCatch(async (req, res, next) => {
  const { requestId, accept } = req.body;

  const request = await Request.findById(requestId)
    .populate("sender", "name")
    .populate("receiver", "name");

  if (!request) return next(new ErrorHandler("Request not found", 404));

  if (request.receiver._id.toString() !== req.user.toString())
    return next(
      new ErrorHandler("You are not authorized to accept this request", 401)
    );

  if (!accept) {
    await request.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Friend Request Rejected",
    });
  }

  const members = [request.sender._id, request.receiver._id];

  await Promise.all([
    Chat.create({
      members,
      name: `${request.sender.name}-${request.receiver.name}`,
    }),
    request.deleteOne(),
  ]);

  emitEvent(req, REFETCH_CHATS, members);

  return res.status(200).json({
    success: true,
    message: "Friend Request Accepted",
    senderId: request.sender._id,
  });
});

const getMyNotifications = TryCatch(async (req, res) => {
  const requests = await Request.find({ receiver: req.user }).populate(
    "sender",
    "name avatar"
  );

  const allRequests = requests.map(({ _id, sender }) => ({
    _id,
    sender: {
      _id: sender._id,
      name: sender.name,
      avatar: getLocalStorageFileUrl(sender.avatar),
    },
  }));

  return res.status(200).json({
    success: true,
    allRequests,
  });
});

const getMyFriends = TryCatch(async (req, res) => {
  const chatId = req.query.chatId;

  const chats = await Chat.find({
    members: req.user,
    groupChat: false,
  }).populate("members", "name avatar");

  const friends = chats.map(({ members }) => {
    const otherUser = getOtherMember(members, req.user);

    return {
      _id: otherUser._id,
      name: otherUser.name,
      avatar: getLocalStorageFileUrl(otherUser.avatar),
    };
  });

  if (chatId) {
    const chat = await Chat.findById(chatId);

    const availableFriends = friends.filter(
      (friend) => !chat.members.includes(friend._id)
    );

    return res.status(200).json({
      success: true,
      friends: availableFriends,
    });
  } else {
    return res.status(200).json({
      success: true,
      friends,
    });
  }
});

const buildAnnouncementForUser = (announcement, userId) => {
  const normalizedUserId = userId.toString();
  const deliveredEntry = (announcement.deliveredTo || []).find(
    (item) => item.user?.toString() === normalizedUserId
  );
  const readEntry = (announcement.readBy || []).find(
    (item) => item.user?.toString() === normalizedUserId
  );

  return {
    _id: announcement._id,
    title: announcement.title,
    body: announcement.body,
    category: announcement.category,
    visible: announcement.visible,
    pinned: announcement.pinned,
    priority: announcement.priority,
    createdAt: announcement.createdAt,
    updatedAt: announcement.updatedAt,
    delivered: Boolean(deliveredEntry),
    deliveredAt: deliveredEntry?.at || null,
    read: Boolean(readEntry),
    readAt: readEntry?.at || null,
  };
};

const getMyAnnouncements = TryCatch(async (req, res) => {
  const announcements = await Announcement.find({ visible: true })
    .sort({ pinned: -1, priority: -1, updatedAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    announcements: announcements.map((announcement) =>
      buildAnnouncementForUser(announcement, req.user)
    ),
  });
});

const getMyPendingAnnouncements = TryCatch(async (req, res) => {
  const announcements = await Announcement.find({
    visible: true,
    "readBy.user": { $ne: req.user },
  }).sort({ pinned: -1, priority: -1, updatedAt: -1 });

  const now = new Date();
  const deliveredAnnouncements = await Promise.all(
    announcements.map(async (announcement) => {
      const alreadyDelivered = (announcement.deliveredTo || []).some(
        (item) => item.user?.toString() === req.user.toString()
      );

      if (!alreadyDelivered) {
        announcement.deliveredTo.push({ user: req.user, at: now });
        await announcement.save();
      }

      return buildAnnouncementForUser(announcement.toObject(), req.user);
    })
  );

  return res.status(200).json({
    success: true,
    announcements: deliveredAnnouncements,
  });
});

const markAnnouncementAsRead = TryCatch(async (req, res, next) => {
  const announcement = await Announcement.findOne({
    _id: req.params.id,
    visible: true,
  });

  if (!announcement)
    return next(new ErrorHandler("Announcement not found", 404));

  const alreadyRead = (announcement.readBy || []).some(
    (item) => item.user?.toString() === req.user.toString()
  );

  const alreadyDelivered = (announcement.deliveredTo || []).some(
    (item) => item.user?.toString() === req.user.toString()
  );

  const now = new Date();
  if (!alreadyDelivered) announcement.deliveredTo.push({ user: req.user, at: now });
  if (!alreadyRead) announcement.readBy.push({ user: req.user, at: now });

  if (!alreadyDelivered || !alreadyRead) await announcement.save();

  return res.status(200).json({
    success: true,
    message: "Announcement marked as read",
    announcement: buildAnnouncementForUser(announcement.toObject(), req.user),
  });
});

export {
  acceptFriendRequest,
  getMyAnnouncements,
  getMyFriends,
  getMyNotifications,
  getMyPendingAnnouncements,
  getMyProfile,
  getUserProfile,
  login,
  logout,
  markAnnouncementAsRead,
  newUser,
  searchUser,
  sendFriendRequest,
  updateMyProfile,
};
