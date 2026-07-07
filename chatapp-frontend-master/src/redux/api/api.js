import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { server } from "../../constants/config";

const api = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({ baseUrl: `${server}/api/v1/` }),
  tagTypes: ["Chat", "User", "Message"],

  endpoints: (builder) => ({
    myChats: builder.query({
      query: () => ({
        url: "chat/my",
        credentials: "include",
      }),
      providesTags: ["Chat"],
    }),

    searchUser: builder.query({
      query: (name) => ({
        url: `user/search?name=${name}`,
        credentials: "include",
      }),
      providesTags: ["User"],
    }),

    sendFriendRequest: builder.mutation({
      query: (data) => ({
        url: "user/sendrequest",
        method: "PUT",
        credentials: "include",
        body: data,
      }),
      invalidatesTags: ["User"],
    }),

    getNotifications: builder.query({
      query: () => ({
        url: `user/notifications`,
        credentials: "include",
      }),
      keepUnusedDataFor: 0,
      providesTags: ["User"],
    }),

    updateMyProfile: builder.mutation({
      query: (data) => ({
        url: "user/me",
        method: "PUT",
        credentials: "include",
        body: data,
      }),
      invalidatesTags: ["User"],
    }),

    publicProfile: builder.query({
      query: (userId) => ({
        url: `user/profile/${userId}`,
        credentials: "include",
      }),
      providesTags: ["User"],
    }),

    acceptFriendRequest: builder.mutation({
      query: (data) => ({
        url: "user/acceptrequest",
        method: "PUT",
        credentials: "include",
        body: data,
      }),
      invalidatesTags: ["Chat"],
    }),

    chatDetails: builder.query({
      query: ({ chatId, populate = false }) => {
        let url = `chat/${chatId}`;
        if (populate) url += "?populate=true";

        return {
          url,
          credentials: "include",
        };
      },
      providesTags: ["Chat"],
    }),

    getMessages: builder.query({
      query: ({ chatId, page }) => ({
        url: `chat/message/${chatId}?page=${page}`,
        credentials: "include",
      }),
      keepUnusedDataFor: 0,
    }),

    searchMessages: builder.query({
      query: ({ chatId, q, page = 1, limit = 20 }) => ({
        url: `chat/message/search/${chatId}?q=${encodeURIComponent(
          q
        )}&page=${page}&limit=${limit}`,
        credentials: "include",
      }),
      keepUnusedDataFor: 0,
    }),

    sendAttachments: builder.mutation({
      query: (data) => ({
        url: "chat/message",
        method: "POST",
        credentials: "include",
        body: data,
      }),
    }),

    forwardMessage: builder.mutation({
      query: (data) => ({
        url: "chat/message/forward",
        method: "POST",
        credentials: "include",
        body: data,
      }),
    }),

    editMessage: builder.mutation({
      query: ({ messageId, content, mentions }) => ({
        url: `chat/message/${messageId}`,
        method: "PATCH",
        credentials: "include",
        body: { content, mentions },
      }),
    }),

    deleteGroupMessage: builder.mutation({
      query: (messageId) => ({
        url: `chat/message/${messageId}`,
        method: "DELETE",
        credentials: "include",
      }),
      invalidatesTags: ["Message"],
    }),

    myGroups: builder.query({
      query: () => ({
        url: "chat/my/groups",
        credentials: "include",
      }),
      providesTags: ["Chat"],
    }),

    availableFriends: builder.query({
      query: (chatId) => {
        let url = `user/friends`;
        if (chatId) url += `?chatId=${chatId}`;

        return {
          url,
          credentials: "include",
        };
      },
      providesTags: ["Chat"],
    }),

    newGroup: builder.mutation({
      query: ({ name, members }) => ({
        url: "chat/new",
        method: "POST",
        credentials: "include",
        body: { name, members },
      }),
      invalidatesTags: ["Chat"],
    }),

    renameGroup: builder.mutation({
      query: ({ chatId, name }) => ({
        url: `chat/${chatId}`,
        method: "PUT",
        credentials: "include",
        body: { name },
      }),
      invalidatesTags: ["Chat"],
    }),

    removeGroupMember: builder.mutation({
      query: ({ chatId, userId }) => ({
        url: `chat/removemember`,
        method: "PUT",
        credentials: "include",
        body: { chatId, userId },
      }),
      invalidatesTags: ["Chat"],
    }),

    addGroupMembers: builder.mutation({
      query: ({ members, chatId }) => ({
        url: `chat/addmembers`,
        method: "PUT",
        credentials: "include",
        body: { members, chatId },
      }),
      invalidatesTags: ["Chat"],
    }),

    deleteChat: builder.mutation({
      query: (chatId) => ({
        url: `chat/${chatId}`,
        method: "DELETE",
        credentials: "include",
      }),
      invalidatesTags: ["Chat"],
    }),

    leaveGroup: builder.mutation({
      query: (chatId) => ({
        url: `chat/leave/${chatId}`,
        method: "DELETE",
        credentials: "include",
      }),
      invalidatesTags: ["Chat"],
    }),

    myAnnouncements: builder.query({
      query: () => ({
        url: "user/announcements",
        credentials: "include",
      }),
      providesTags: ["User"],
    }),

    pendingAnnouncements: builder.query({
      query: () => ({
        url: "user/announcements/pending",
        credentials: "include",
      }),
      keepUnusedDataFor: 0,
      providesTags: ["User"],
    }),

    markAnnouncementRead: builder.mutation({
      query: (announcementId) => ({
        url: `user/announcements/${announcementId}/read`,
        method: "PUT",
        credentials: "include",
      }),
      invalidatesTags: ["User"],
    }),
  }),
});

export default api;
export const {
  useMyChatsQuery,
  useLazySearchUserQuery,
  useSendFriendRequestMutation,
  useGetNotificationsQuery,
  usePublicProfileQuery,
  useAcceptFriendRequestMutation,
  useChatDetailsQuery,
  useGetMessagesQuery,
  useLazyGetMessagesQuery,
  useLazySearchMessagesQuery,
  useSendAttachmentsMutation,
  useForwardMessageMutation,
  useEditMessageMutation,
  useDeleteGroupMessageMutation,
  useMyGroupsQuery,
  useAvailableFriendsQuery,
  useNewGroupMutation,
  useRenameGroupMutation,
  useRemoveGroupMemberMutation,
  useAddGroupMembersMutation,
  useDeleteChatMutation,
  useLeaveGroupMutation,
  useMyAnnouncementsQuery,
  usePendingAnnouncementsQuery,
  useMarkAnnouncementReadMutation,
  useUpdateMyProfileMutation,
} = api;
