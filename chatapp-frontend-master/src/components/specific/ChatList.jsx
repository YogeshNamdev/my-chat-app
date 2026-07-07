import { Search as SearchIcon } from "@mui/icons-material";
import { InputAdornment, Stack, TextField, Typography } from "@mui/material";
import React, { useMemo, useState } from "react";
import ChatItem from "../shared/ChatItem";

const ChatList = ({
  w = "100%",
  chats = [],
  chatId,
  onlineUsers = [],
  newMessagesAlert = [
    {
      chatId: "",
      count: 0,
    },
  ],
  pinnedChatIds = [],
  recentChatIds = [],
  onTogglePin,
  handleDeleteChat,
}) => {
  const [search, setSearch] = useState("");

  const orderedChats = useMemo(() => {
    const unreadOrder = new Map(
      newMessagesAlert
        .filter((alert) => alert.chatId && alert.count > 0)
        .map((alert, index) => [alert.chatId, index])
    );
    const pinnedOrder = new Map(
      pinnedChatIds.map((pinnedChatId, index) => [pinnedChatId, index])
    );
    const recentOrder = new Map(
      recentChatIds.map((recentChatId, index) => [recentChatId, index])
    );

    return [...chats].sort((first, second) => {
      const firstUnread = unreadOrder.has(first._id);
      const secondUnread = unreadOrder.has(second._id);

      if (firstUnread || secondUnread) {
        if (firstUnread && secondUnread) {
          return unreadOrder.get(first._id) - unreadOrder.get(second._id);
        }

        return firstUnread ? -1 : 1;
      }

      const firstPinned = pinnedOrder.has(first._id);
      const secondPinned = pinnedOrder.has(second._id);

      if (firstPinned || secondPinned) {
        if (firstPinned && secondPinned) {
          return pinnedOrder.get(first._id) - pinnedOrder.get(second._id);
        }

        return firstPinned ? -1 : 1;
      }

      const firstRecent = recentOrder.has(first._id);
      const secondRecent = recentOrder.has(second._id);

      if (firstRecent || secondRecent) {
        if (firstRecent && secondRecent) {
          return recentOrder.get(first._id) - recentOrder.get(second._id);
        }

        return firstRecent ? -1 : 1;
      }

      return 0;
    });
  }, [chats, newMessagesAlert, pinnedChatIds, recentChatIds]);

  const filteredChats = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return orderedChats;

    return orderedChats.filter((chat) =>
      chat.name?.toLowerCase().includes(query)
    );
  }, [orderedChats, search]);

  return (
    <Stack width={w} direction={"column"} height={"100%"}>
      <Stack
        padding={"0.75rem"}
        sx={{
          borderBottom: "1px solid var(--chattu-border, #edf2f7)",
          backgroundColor: "var(--chattu-panel, #ffffff)",
        }}
      >
        <TextField
          size="small"
          fullWidth
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </Stack>

      <Stack direction={"column"} overflow={"auto"} flex={1}>
        {filteredChats?.map((data, index) => {
          const { avatar, _id, name, groupChat, members } = data;

          const newMessageAlert = newMessagesAlert.find(
            ({ chatId }) => chatId === _id
          );

          const isOnline = members?.some((member) =>
            onlineUsers.includes(member)
          );

          return (
            <ChatItem
              index={index}
              newMessageAlert={newMessageAlert}
              isOnline={isOnline}
              avatar={avatar}
              name={name}
              _id={_id}
              key={_id}
              groupChat={groupChat}
              sameSender={chatId === _id}
              handleDeleteChat={handleDeleteChat}
              pinned={pinnedChatIds.includes(_id)}
              onTogglePin={onTogglePin}
            />
          );
        })}

        {filteredChats?.length === 0 && (
          <Typography textAlign={"center"} padding="1rem" color="text.secondary">
            No chats found
          </Typography>
        )}
      </Stack>
    </Stack>
  );
};

export default ChatList;
