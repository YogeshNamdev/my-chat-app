import { userSocketIDs } from "../constants/runtime.js";

export const getOtherMember = (members, userId) =>
  members.find((member) => member._id.toString() !== userId.toString());

export const hasGroupAdminRights = (chat, userId) => {
  if (!chat?.groupChat || !userId) return false;

  const normalizedUserId = userId.toString();
  const creatorId = chat.creator?._id || chat.creator;

  if (creatorId?.toString() === normalizedUserId) return true;

  return (chat.groupAdmins || []).some((admin) => {
    const adminId = admin?._id || admin;
    return adminId?.toString() === normalizedUserId;
  });
};

export const getSockets = (users = []) => {
  const sockets = users.map((user) => userSocketIDs.get(user.toString()));

  return sockets;
};

export const getBase64 = (file) =>
  `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
