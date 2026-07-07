import { createSlice } from "@reduxjs/toolkit";
import { getOrSaveFromStorage } from "../../lib/features";
import { NEW_MESSAGE_ALERT } from "../../constants/events";

const initialState = {
  notificationCount: 0,
  newMessagesAlert: getOrSaveFromStorage({
    key: NEW_MESSAGE_ALERT,
    get: true,
  }) || [
    {
      chatId: "",
      count: 0,
    },
  ],
};

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    incrementNotification: (state) => {
      state.notificationCount += 1;
    },
    setNotificationCount: (state, action) => {
      state.notificationCount = action.payload || 0;
    },
    resetNotificationCount: (state) => {
      state.notificationCount = 0;
    },

    setNewMessagesAlert: (state, action) => {
      const chatId = action.payload.chatId;
      const mentioned =
        action.payload.mentionedUserIds?.includes(action.payload.currentUserId) ||
        action.payload.mentioned === true;

      const index = state.newMessagesAlert.findIndex(
        (item) => item.chatId === chatId
      );

      if (index !== -1) {
        const updatedAlert = {
          ...state.newMessagesAlert[index],
          count: state.newMessagesAlert[index].count + 1,
          mentioned: state.newMessagesAlert[index].mentioned || mentioned,
        };
        state.newMessagesAlert.splice(index, 1);
        state.newMessagesAlert.unshift(updatedAlert);
      } else {
        state.newMessagesAlert.unshift({
          chatId,
          count: 1,
          mentioned,
        });
      }
    },

    removeNewMessagesAlert: (state, action) => {
      state.newMessagesAlert = state.newMessagesAlert.filter(
        (item) => item.chatId !== action.payload
      );
    },
  },
});

export default chatSlice;
export const {
  incrementNotification,
  resetNotificationCount,
  setNotificationCount,
  setNewMessagesAlert,
  removeNewMessagesAlert,
} = chatSlice.actions;
