import {
  Box,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import React, { memo } from "react";
import {
  Delete as DeleteIcon,
  Edit as EditIcon,
  Forward as ForwardIcon,
  Reply as ReplyIcon,
} from "@mui/icons-material";
import { lightBlue } from "../../constants/color";
import { fileFormat, getDisplayFileUrl } from "../../lib/features";
import RenderAttachment from "./RenderAttachment";
import MessageTimestamp from "./MessageTimestamp";
import { motion } from "framer-motion";
import { useDeleteGroupMessageMutation } from "../../redux/api/api";
import toast from "react-hot-toast";
import { isRichTextContent, sanitizeRichText } from "../../lib/richText";
import RichMessagePreview from "./RichMessagePreview";

const renderMentionedContent = (content, mentions = [], currentUserId) => {
  if (!content || mentions.length === 0) return content;

  const parts = [content];
  mentions.forEach((mention) => {
    const mentionText = `@${mention.name}`;
    for (let index = parts.length - 1; index >= 0; index -= 1) {
      const part = parts[index];
      if (typeof part !== "string") continue;

      const split = part.split(mentionText);
      if (split.length === 1) continue;

      parts.splice(
        index,
        1,
        ...split.flatMap((item, splitIndex) =>
          splitIndex === split.length - 1
            ? [item]
            : [
                item,
                {
                  key: `${mention.user}-${index}-${splitIndex}`,
                  name: mention.name,
                  user: mention.user,
                },
              ]
        )
      );
    }
  });

  return parts.map((part, index) => {
    if (typeof part === "string") return part;

    const isMe = part.user?.toString() === currentUserId?.toString();
    return (
      <Box
        key={part.key || index}
        component="span"
        sx={{
          px: "0.25rem",
          py: "0.05rem",
          borderRadius: "0.35rem",
          fontWeight: 700,
          color: isMe ? "#7c2d12" : "#174ea6",
          bgcolor: isMe ? "#ffedd5" : "#dbeafe",
        }}
      >
        @{part.name}
      </Box>
    );
  });
};

const getReplyPreviewText = (replyTo) => {
  if (!replyTo) return "";
  if (replyTo.deleted) return "This message was deleted.";
  if (replyTo.content) return replyTo.content;
  if (replyTo.attachments?.length)
    return replyTo.attachments
      .map((attachment) => attachment.original_name || attachment.file_type || "Attachment")
      .join(", ");
  return "Message";
};

const MessageComponent = ({
  message,
  user,
  groupCreatorId,
  groupAdminIds = [],
  canManageGroup,
  currentUserId,
  onReply,
  onForward,
  onEdit,
  messageRef,
  highlighted,
}) => {
  const {
    sender,
    content,
    attachments = [],
    createdAt,
    system,
    mentions = [],
    deleted,
    replyTo,
    forwarded,
    edited,
  } = message;
  const [menuAnchor, setMenuAnchor] = React.useState(null);
  const [now, setNow] = React.useState(Date.now());
  const [deleteGroupMessage, { isLoading: isDeleting }] =
    useDeleteGroupMessageMutation();

  const sameSender = sender?._id === user?._id;
  const isGroupCreator =
    groupCreatorId && sender?._id?.toString() === groupCreatorId?.toString();
  const isGroupAdmin = groupAdminIds.some(
    (adminId) => adminId?.toString() === sender?._id?.toString()
  );
  const canDelete =
    canManageGroup && !system && !deleted;
  const canEdit =
    Boolean(message._id) &&
    sameSender &&
    !deleted &&
    !system &&
    attachments.length === 0 &&
    now - new Date(createdAt).getTime() <= 10 * 60 * 1000;
  const mentionedMe = mentions.some(
    (mention) => mention.user?.toString() === currentUserId?.toString()
  );
  const richText = isRichTextContent(content);

  React.useEffect(() => {
    if (!sameSender || deleted || system) return undefined;

    const intervalId = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(intervalId);
  }, [sameSender, deleted, system]);

  const deleteHandler = async () => {
    try {
      const { data } = await deleteGroupMessage(message._id).unwrap();
      toast.success(data?.message || "Message deleted");
    } catch (error) {
      toast.error(error?.data?.message || "Could not delete message");
    }
  };

  const openMessageMenu = (event) => {
    event.preventDefault();
    if (system) return;
    setMenuAnchor(event.currentTarget);
  };

  const closeMessageMenu = () => setMenuAnchor(null);

  const replyHandler = () => {
    closeMessageMenu();
    onReply?.(message);
  };

  const forwardHandler = () => {
    closeMessageMenu();
    onForward?.(message);
  };

  const editHandler = () => {
    closeMessageMenu();
    onEdit?.(message);
  };

  if (system) {
    return (
      <motion.div
        ref={messageRef}
        initial={{ opacity: 0, scale: 0.96 }}
        whileInView={{ opacity: 1, scale: 1 }}
        style={{
          alignSelf: "center",
          backgroundColor: "var(--chattu-system, #e7eef5)",
          color: "#374151",
          borderRadius: "999px",
          padding: "0.35rem 0.85rem",
          maxWidth: "80%",
          textAlign: "center",
          outline: highlighted ? "2px solid #f59e0b" : "none",
          transition: "outline 180ms ease",
        }}
      >
        <Typography variant="body2">{content}</Typography>
        <MessageTimestamp value={createdAt} />
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={messageRef}
      onContextMenu={openMessageMenu}
      initial={{ opacity: 0, x: "-100%" }}
      whileInView={{ opacity: 1, x: 0 }}
      style={{
        alignSelf: sameSender ? "flex-end" : "flex-start",
        backgroundColor: sameSender
          ? "var(--chattu-outgoing, #d8edf7)"
          : "var(--chattu-incoming, white)",
        color: "var(--chattu-primary-text, #263645)",
        borderRadius: "0.5rem",
        padding: "0.65rem 0.75rem",
        width: "fit-content",
        boxShadow: "0 1px 4px rgba(16, 42, 67, 0.08)",
        outline: highlighted ? "2px solid #f59e0b" : "none",
        transition: "outline 180ms ease, background-color 180ms ease",
      }}
    >
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={closeMessageMenu}
        anchorOrigin={{ vertical: "bottom", horizontal: sameSender ? "right" : "left" }}
        transformOrigin={{ vertical: "top", horizontal: sameSender ? "right" : "left" }}
      >
        <MenuItem onClick={replyHandler}>
          <ReplyIcon fontSize="small" sx={{ mr: 1 }} />
          Reply
        </MenuItem>
        <MenuItem onClick={forwardHandler}>
          <ForwardIcon fontSize="small" sx={{ mr: 1 }} />
          Forward
        </MenuItem>
        {canEdit && (
          <MenuItem onClick={editHandler}>
            <EditIcon fontSize="small" sx={{ mr: 1 }} />
            Edit
          </MenuItem>
        )}
      </Menu>

      {!sameSender && (
        <Stack direction="row" alignItems="center" spacing="0.5rem">
          <Typography color={lightBlue} fontWeight={"600"} variant="caption">
            {sender.name}
          </Typography>
          {isGroupCreator && (
            <Chip
              label="Group Creator"
              size="small"
              color="primary"
              variant="outlined"
              sx={{ height: "1.25rem", fontSize: "0.65rem" }}
            />
          )}
          {!isGroupCreator && isGroupAdmin && (
            <Chip
              label="Group Admin"
              size="small"
              color="secondary"
              variant="outlined"
              sx={{ height: "1.25rem", fontSize: "0.65rem" }}
            />
          )}
          {mentionedMe && (
            <Chip
              label="Mentioned you"
              size="small"
              color="warning"
              variant="outlined"
              sx={{ height: "1.25rem", fontSize: "0.65rem" }}
            />
          )}
        </Stack>
      )}

      {sameSender && isGroupCreator && (
        <Stack direction="row" justifyContent="flex-end" spacing="0.5rem">
          <Chip
            label="Group Creator"
            size="small"
            color="primary"
            variant="outlined"
            sx={{ height: "1.25rem", fontSize: "0.65rem" }}
          />
        </Stack>
      )}

      {sameSender && !isGroupCreator && isGroupAdmin && (
        <Stack direction="row" justifyContent="flex-end" spacing="0.5rem">
          <Chip
            label="Group Admin"
            size="small"
            color="secondary"
            variant="outlined"
            sx={{ height: "1.25rem", fontSize: "0.65rem" }}
          />
        </Stack>
      )}

      {forwarded && (
        <Typography
          variant="caption"
          color="text.secondary"
          fontStyle="italic"
          display="block"
          mb="0.25rem"
        >
          Forwarded
        </Typography>
      )}

      {replyTo?.message && (
        <Box
          sx={{
            borderLeft: "3px solid var(--chattu-accent, #315f7a)",
            bgcolor: "rgba(255, 255, 255, 0.6)",
            borderRadius: "0.35rem",
            px: "0.6rem",
            py: "0.35rem",
            mb: "0.45rem",
            maxWidth: "18rem",
          }}
        >
          <Typography variant="caption" fontWeight={700} color={lightBlue}>
            {replyTo.sender?.name || "Message"}
          </Typography>
          <RichMessagePreview
            content={getReplyPreviewText(replyTo)}
            deleted={replyTo.deleted}
          />
        </Box>
      )}

      <Stack direction="row" alignItems="flex-start" spacing="0.25rem">
        {content && richText && !deleted ? (
          <Box
            sx={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              "& p": { margin: "0 0 0.65rem" },
              "& p:last-child": { marginBottom: 0 },
              "& ul, & ol": { margin: "0.35rem 0 0.35rem 1.25rem", padding: 0 },
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(content) }}
          />
        ) : (
          content && (
            <Typography
              fontStyle={deleted ? "italic" : "normal"}
              sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
            >
              {renderMentionedContent(content, mentions, currentUserId)}
            </Typography>
          )
        )}
        {canDelete && (
          <Tooltip title="Delete message">
            <span>
              <IconButton
                size="small"
                onClick={deleteHandler}
                disabled={isDeleting}
                sx={{ mt: "-0.35rem" }}
              >
                <DeleteIcon fontSize="inherit" />
              </IconButton>
            </span>
          </Tooltip>
        )}
      </Stack>

      {attachments.length > 0 &&
        attachments.map((attachment, index) => {
          const url = attachment.url;
          const displayUrl = getDisplayFileUrl(url);
          const file = fileFormat(attachment);

          return (
            <Box key={index}>
              {displayUrl ? (
                <a
                  href={displayUrl}
                  target="_blank"
                  rel="noreferrer"
                  download={attachment.original_name || true}
                  style={{
                    color: "black",
                  }}
                >
                  {RenderAttachment(file, displayUrl, attachment)}
                </a>
              ) : (
                RenderAttachment(file, url, attachment)
              )}
            </Box>
          );
        })}

      <MessageTimestamp value={createdAt} edited={edited} />
    </motion.div>
  );
};

export default memo(MessageComponent);
