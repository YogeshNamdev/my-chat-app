import React, { memo } from "react";
import { Link } from "../styles/StyledComponents";
import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import AvatarCard from "./AvatarCard";
import { motion } from "framer-motion";
import {
  PushPin as PushPinIcon,
  PushPinOutlined as PushPinOutlinedIcon,
} from "@mui/icons-material";

const ChatItem = ({
  avatar = [],
  name,
  _id,
  groupChat = false,
  sameSender,
  isOnline,
  newMessageAlert,
  index = 0,
  handleDeleteChat,
  pinned = false,
  onTogglePin,
}) => {
  const unreadCount = newMessageAlert?.count || 0;
  const hasUnread = unreadCount > 0;

  const togglePinHandler = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onTogglePin?.(_id);
  };

  return (
    <Link
      sx={{
        padding: "0",
      }}
      to={`/chat/${_id}`}
      onContextMenu={(e) => handleDeleteChat(e, _id, groupChat)}
    >
      <motion.div
        initial={{ opacity: 0, y: "-100%" }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 * index }}
        style={{
          display: "flex",
          gap: "1rem",
          alignItems: "center",
          backgroundColor: hasUnread
            ? "var(--chattu-selected, rgba(216, 237, 247, 0.82))"
            : sameSender
            ? "var(--chattu-selected, #d8edf7)"
            : "unset",
          color: "var(--chattu-primary-text, #263645)",
          position: "relative",
          padding: "1rem",
          borderBottom: "1px solid var(--chattu-border, #edf2f7)",
          borderLeft: hasUnread
            ? "4px solid var(--chattu-accent, #315f7a)"
            : "4px solid transparent",
        }}
      >
        <AvatarCard avatar={avatar} />

        <Stack minWidth={0} flex={1} pr="2.5rem">
          <Stack direction="row" alignItems="center" spacing="0.35rem">
            {pinned && (
              <PushPinIcon
                fontSize="inherit"
                sx={{ color: "var(--chattu-accent, #315f7a)" }}
              />
            )}
            <Typography noWrap fontWeight={hasUnread ? 800 : 400}>
              {name}
            </Typography>
          </Stack>
          {hasUnread && (
            <Typography
              variant="body2"
              color="var(--chattu-accent, #315f7a)"
              fontWeight={700}
              noWrap
            >
              {unreadCount} New Message{unreadCount > 1 ? "s" : ""}
              {newMessageAlert.mentioned ? " - mentioned you" : ""}
            </Typography>
          )}
        </Stack>

        {hasUnread && (
          <Box
            sx={{
              position: "absolute",
              right: isOnline ? "3.25rem" : "1.75rem",
              top: "1rem",
              minWidth: "1.35rem",
              height: "1.35rem",
              px: "0.35rem",
              borderRadius: "999px",
              bgcolor: "error.main",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.72rem",
              fontWeight: 800,
              lineHeight: 1,
            }}
          >
            {unreadCount}
          </Box>
        )}

        <Tooltip title={pinned ? "Unpin chat" : "Pin chat"}>
          <IconButton
            size="small"
            onClick={togglePinHandler}
            sx={{
              position: "absolute",
              right: isOnline ? "2.25rem" : "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              color: pinned
                ? "var(--chattu-accent, #315f7a)"
                : "text.secondary",
            }}
          >
            {pinned ? (
              <PushPinIcon fontSize="small" />
            ) : (
              <PushPinOutlinedIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>

        {isOnline && (
          <Box
            sx={{
              width: "10px",
              height: "10px",
              borderRadius: "50%",
              backgroundColor: "green",
              position: "absolute",
              top: "50%",
              right: "1rem",
              transform: "translateY(-50%)",
            }}
          />
        )}
      </motion.div>
    </Link>
  );
};

export default memo(ChatItem);
