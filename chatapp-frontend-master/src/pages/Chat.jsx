import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AppLayout from "../components/layout/AppLayout";
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { grayColor, orange } from "../constants/color";
import {
  AttachFile as AttachFileIcon,
  AdminPanelSettings as AdminPanelSettingsIcon,
  ArrowBack as ArrowBackIcon,
  ArrowForward as ArrowForwardIcon,
  AccessTime as AccessTimeIcon,
  Close as CloseIcon,
  FormatAlignCenter as FormatAlignCenterIcon,
  FormatAlignLeft as FormatAlignLeftIcon,
  FormatAlignRight as FormatAlignRightIcon,
  FormatBold as FormatBoldIcon,
  FormatItalic as FormatItalicIcon,
  FormatListBulleted as FormatListBulletedIcon,
  FormatUnderlined as FormatUnderlinedIcon,
  Group as GroupIcon,
  Info as InfoIcon,
  OpenInFull as OpenInFullIcon,
  Person as PersonIcon,
  Search as SearchIcon,
  SearchOff as SearchOffIcon,
  Send as SendIcon,
} from "@mui/icons-material";
import { InputBox } from "../components/styles/StyledComponents";
import FileMenu from "../components/dialogs/FileMenu";
import MessageComponent from "../components/shared/MessageComponent";
import MessageTimestamp from "../components/shared/MessageTimestamp";
import RichMessagePreview from "../components/shared/RichMessagePreview";
import { getSocket } from "../socket";
import {
  ALERT,
  CHAT_JOINED,
  CHAT_LEAVED,
  MESSAGE_DELETED,
  MESSAGE_EDITED,
  NEW_MESSAGE,
  START_TYPING,
  STOP_TYPING,
} from "../constants/events";
import {
  useChatDetailsQuery,
  useEditMessageMutation,
  useForwardMessageMutation,
  useGetMessagesQuery,
  useLazyGetMessagesQuery,
  useLazySearchMessagesQuery,
  useMyChatsQuery,
} from "../redux/api/api";
import { useErrors, useSocketEvents } from "../hooks/hook";
import { useInfiniteScrollTop } from "6pp";
import { useDispatch } from "react-redux";
import { setIsFileMenu } from "../redux/reducers/misc";
import { removeNewMessagesAlert } from "../redux/reducers/chat";
import { TypingLoader } from "../components/layout/Loaders";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  isEmptyRichText,
  getNodeText,
  isRichTextContent,
  plainTextToHtml,
  sanitizeRichText,
} from "../lib/richText";

const getMessagePreviewText = (message) => {
  if (!message) return "";
  if (message.deleted) return "This message was deleted.";
  if (message.content) return message.content;
  if (message.attachments?.length)
    return message.attachments
      .map((attachment) => attachment.original_name || attachment.file_type || "Attachment")
      .join(", ");
  return "Message";
};

const normalizeId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    if (typeof value.$oid === "string") return value.$oid;
    if (typeof value.toString === "function") {
      const stringValue = value.toString();
      if (stringValue !== "[object Object]") return stringValue;
    }
  }
  return "";
};

const getApiErrorMessage = (error, fallback) =>
  error?.data?.message ||
  error?.error ||
  error?.message ||
  (typeof error === "string" ? error : fallback);

const Chat = ({ chatId, user, openProfilePanel }) => {
  const socket = getSocket();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const containerRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const messageRefs = useRef(new Map());
  const highlightTimeout = useRef(null);

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [selectedMentions, setSelectedMentions] = useState([]);
  const [page, setPage] = useState(1);
  const [fileMenuAnchor, setFileMenuAnchor] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [messageToForward, setMessageToForward] = useState(null);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeHtml, setComposeHtml] = useState("");
  const [forwardSearch, setForwardSearch] = useState("");
  const [selectedForwardChatIds, setSelectedForwardChatIds] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchPage, setSearchPage] = useState(1);
  const [activeSearchMessageId, setActiveSearchMessageId] = useState(null);

  const [IamTyping, setIamTyping] = useState(false);
  const [userTyping, setUserTyping] = useState(false);
  const typingTimeout = useRef(null);
  const composeEditorRef = useRef(null);

  const chatDetails = useChatDetailsQuery({
    chatId,
    populate: true,
    skip: !chatId,
  });

  const oldMessagesChunk = useGetMessagesQuery({ chatId, page });
  const myChats = useMyChatsQuery("");
  const [fetchMessagePage, { isFetching: isJumpingToMessage }] =
    useLazyGetMessagesQuery();
  const [
    searchMessages,
    { data: searchResultsData, isFetching: isSearching, isError: isSearchError, error: searchError },
  ] = useLazySearchMessagesQuery();
  const [editMessage, { isLoading: isEditing }] = useEditMessageMutation();
  const [forwardMessage, { isLoading: isForwarding }] =
    useForwardMessageMutation();

  const { data: oldMessages, setData: setOldMessages } = useInfiniteScrollTop(
    containerRef,
    oldMessagesChunk.data?.totalPages,
    page,
    setPage,
    oldMessagesChunk.data?.messages
  );

  const errors = [
    { isError: chatDetails.isError, error: chatDetails.error },
    { isError: oldMessagesChunk.isError, error: oldMessagesChunk.error },
    { isError: isSearchError, error: searchError },
  ];

  const members = chatDetails?.data?.chat?.members || [];
  const memberIds = useMemo(
    () => members.map((member) => normalizeId(member._id || member)),
    [members]
  );
  const memberIdKey = memberIds.join(",");
  const mentionableMembers = chatDetails?.data?.chat?.groupChat
    ? members.filter((member) => member._id !== user?._id)
    : [];
  const groupCreatorId = chatDetails?.data?.chat?.groupChat
    ? normalizeId(
        chatDetails?.data?.chat?.creator?._id || chatDetails?.data?.chat?.creator
      )
    : null;
  const groupCreator = chatDetails?.data?.chat?.groupChat
    ? chatDetails?.data?.chat?.creator
    : null;
  const groupAdminIds = chatDetails?.data?.chat?.groupChat
    ? (chatDetails?.data?.chat?.groupAdmins || []).map((admin) =>
        normalizeId(admin._id || admin)
      )
    : [];
  const canManageGroup = Boolean(chatDetails?.data?.chat?.canManageGroup);
  const isComposerExpanded = Boolean(replyingTo || editingMessage);
  const mentionQuery = (() => {
    const match = message.match(/(^|\s)@([^\s@]*)$/);
    return match ? match[2].toLowerCase() : null;
  })();
  const mentionSuggestions =
    mentionQuery === null
      ? []
      : mentionableMembers
          .filter((member) => member.name.toLowerCase().includes(mentionQuery))
          .slice(0, 5);

  const messageOnChange = (e) => {
    const value = e.target.value;
    setMessage(value);
    setSelectedMentions((prev) =>
      prev.filter((mention) => value.includes(`@${mention.name}`))
    );

    if (!IamTyping) {
      socket.emit(START_TYPING, { members: memberIds, chatId });
      setIamTyping(true);
    }

    if (typingTimeout.current) clearTimeout(typingTimeout.current);

    typingTimeout.current = setTimeout(() => {
      socket.emit(STOP_TYPING, { members: memberIds, chatId });
      setIamTyping(false);
    }, [2000]);
  };

  const selectMention = (member) => {
    setMessage((prev) => {
      const next = prev.replace(/(^|\s)@([^\s@]*)$/, `$1@${member.name} `);
      return next;
    });
    setSelectedMentions((prev) =>
      prev.some((mention) => (mention._id || mention.user) === member._id)
        ? prev
        : [...prev, member]
    );
  };

  const handleFileOpen = (e) => {
    dispatch(setIsFileMenu(true));
    setFileMenuAnchor(e.currentTarget);
  };

  const handleReply = (selectedMessage) => {
    setEditingMessage(null);
    setReplyingTo(selectedMessage);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleForward = (selectedMessage) => {
    setMessageToForward(selectedMessage);
    setSelectedForwardChatIds([]);
    setForwardSearch("");
  };

  const handleEdit = (selectedMessage) => {
    setReplyingTo(null);
    setEditingMessage(selectedMessage);
    setMessage(selectedMessage.content || "");
    setSelectedMentions(selectedMessage.mentions || []);
    if (isRichTextContent(selectedMessage.content || "")) {
      setComposeHtml(selectedMessage.content || "");
      setComposeOpen(true);
    } else {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const cancelEdit = () => {
    setEditingMessage(null);
    setMessage("");
    setSelectedMentions([]);
  };

  const closeForwardDialog = () => {
    if (isForwarding) return;
    setMessageToForward(null);
    setSelectedForwardChatIds([]);
    setForwardSearch("");
  };

  const toggleForwardChat = (selectedChatId) => {
    setSelectedForwardChatIds((prev) =>
      prev.includes(selectedChatId)
        ? prev.filter((id) => id !== selectedChatId)
        : [...prev, selectedChatId]
    );
  };

  const submitForward = async () => {
    if (!messageToForward || selectedForwardChatIds.length === 0) return;

    try {
      const data = await forwardMessage({
        messageId: messageToForward._id,
        chatIds: selectedForwardChatIds,
      }).unwrap();
      toast.success(data?.message || "Message forwarded");
      closeForwardDialog();
    } catch (error) {
      toast.error(error?.data?.message || "Could not forward message");
    }
  };

  const setMessageRef = useCallback((messageId, node) => {
    const normalizedMessageId = normalizeId(messageId);
    if (!normalizedMessageId) return;

    if (node) messageRefs.current.set(normalizedMessageId, node);
    else messageRefs.current.delete(normalizedMessageId);
  }, []);

  const scrollToMessage = useCallback((messageId) => {
    const normalizedMessageId = normalizeId(messageId);
    const node = messageRefs.current.get(normalizedMessageId);

    if (!node) return false;

    node.scrollIntoView({ behavior: "smooth", block: "center" });
    setActiveSearchMessageId(normalizedMessageId);

    if (highlightTimeout.current) clearTimeout(highlightTimeout.current);
    highlightTimeout.current = setTimeout(() => {
      setActiveSearchMessageId(null);
    }, 2200);

    return true;
  }, []);

  const jumpToSearchResult = async (result) => {
    const messageId = normalizeId(result?._id);
    if (!messageId) return;

    if (scrollToMessage(messageId)) return;

    try {
      const data = await fetchMessagePage({
        chatId,
        page: result.messagePage || 1,
      }).unwrap();

      setOldMessages(data.messages || []);
      setPage(result.messagePage || 1);

      setTimeout(() => {
        if (!scrollToMessage(messageId)) {
          toast.error("Message is not loaded yet. Please try again.");
        }
      }, 120);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not open message"));
    }
  };

  const getSelectedMentionIds = () =>
    selectedMentions
      .map((mention) => normalizeId(mention._id || mention.user))
      .filter(Boolean);

  const updateMessageInLists = useCallback(
    (updatedMessage) => {
      const applyUpdate = (prev) =>
        prev.map((item) =>
          normalizeId(item._id) === normalizeId(updatedMessage._id)
            ? { ...item, ...updatedMessage }
            : item
        );

      setMessages(applyUpdate);
      setOldMessages(applyUpdate);
    },
    [setOldMessages]
  );

  const sendMessageContent = (content, mentionIds = getSelectedMentionIds()) => {
    socket.emit(NEW_MESSAGE, {
      chatId,
      members: memberIds,
      message: content,
      mentions: mentionIds,
      replyTo: replyingTo?._id,
    });
    setMessage("");
    setSelectedMentions([]);
    setReplyingTo(null);
  };

  const submitHandler = async (e) => {
    e.preventDefault();

    if (!message.trim()) return;

    if (editingMessage) {
      const messageId = normalizeId(editingMessage._id);
      if (!messageId) {
        toast.error("Could not edit message");
        return;
      }

      try {
        const data = await editMessage({
          messageId,
          content: message,
          mentions: getSelectedMentionIds(),
        }).unwrap();
        updateMessageInLists(data.editedMessage);
        toast.success(data?.message || "Message edited");
        cancelEdit();
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Could not edit message"));
      }
      return;
    }

    sendMessageContent(message);
  };

  const openCompose = () => {
    setComposeHtml(message ? plainTextToHtml(message) : "");
    setComposeOpen(true);
    setTimeout(() => composeEditorRef.current?.focus(), 50);
  };

  const closeCompose = () => setComposeOpen(false);

  const runComposeCommand = (command, value = null) => {
    composeEditorRef.current?.focus();
    document.execCommand(command, false, value);
    setComposeHtml(composeEditorRef.current?.innerHTML || "");
  };

  const sendComposeMessage = async () => {
    const rawHtml = composeEditorRef.current?.innerHTML || composeHtml;
    const sanitizedHtml = sanitizeRichText(rawHtml);

    if (isEmptyRichText(sanitizedHtml)) return;

    if (editingMessage) {
      const messageId = normalizeId(editingMessage._id);
      if (!messageId) {
        toast.error("Could not edit message");
        return;
      }

      try {
        const data = await editMessage({
          messageId,
          content: sanitizedHtml,
          mentions: getSelectedMentionIds(),
        }).unwrap();
        updateMessageInLists(data.editedMessage);
        toast.success(data?.message || "Message edited");
        cancelEdit();
        setComposeOpen(false);
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Could not edit message"));
      }
      return;
    }

    sendMessageContent(sanitizedHtml, []);
    setComposeHtml("");
    setComposeOpen(false);
  };

  const inputKeyDownHandler = (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;

    e.preventDefault();
    submitHandler(e);
  };

  useEffect(() => {
    if (!memberIds.length) return;

    socket.emit(CHAT_JOINED, { userId: user._id, members: memberIds });
    dispatch(removeNewMessagesAlert(chatId));

    return () => {
      setMessages([]);
      setMessage("");
      setReplyingTo(null);
      setEditingMessage(null);
      setMessageToForward(null);
      setSearchOpen(false);
      setSearchQuery("");
      setSearchPage(1);
      setActiveSearchMessageId(null);
      messageRefs.current.clear();
      if (highlightTimeout.current) clearTimeout(highlightTimeout.current);
      setOldMessages([]);
      setPage(1);
      socket.emit(CHAT_LEAVED, { userId: user._id, members: memberIds });
    };
  }, [chatId, dispatch, memberIdKey, socket, user._id]);

  const trimmedSearchQuery = searchQuery.trim();

  useEffect(() => {
    setSearchPage(1);
  }, [chatId, trimmedSearchQuery]);

  useEffect(() => {
    if (!searchOpen || !trimmedSearchQuery) return undefined;

    const timeoutId = setTimeout(() => {
      searchMessages({
        chatId,
        q: trimmedSearchQuery,
        page: searchPage,
        limit: 20,
      });
    }, 250);

    return () => clearTimeout(timeoutId);
  }, [chatId, searchMessages, searchOpen, searchPage, trimmedSearchQuery]);

  useEffect(() => {
    if (bottomRef.current)
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (chatDetails.isError) return navigate("/");
  }, [chatDetails.isError]);

  const newMessagesListener = useCallback(
    (data) => {
      if (data.chatId !== chatId) return;

      setMessages((prev) => [...prev, data.message]);
    },
    [chatId]
  );

  const startTypingListener = useCallback(
    (data) => {
      if (data.chatId !== chatId) return;

      setUserTyping(true);
    },
    [chatId]
  );

  const stopTypingListener = useCallback(
    (data) => {
      if (data.chatId !== chatId) return;
      setUserTyping(false);
    },
    [chatId]
  );

  const messageDeletedListener = useCallback(
    (data) => {
      if (data.chatId !== chatId) return;

      const markDeleted = (prev) =>
        prev.map((item) =>
          item._id === data.messageId
            ? {
                ...item,
                content: "This message was deleted.",
                attachments: [],
                mentions: [],
                deleted: true,
              }
            : item
        );

      setMessages(markDeleted);
      setOldMessages(markDeleted);
    },
    [chatId, setOldMessages]
  );

  const messageEditedListener = useCallback(
    (data) => {
      if (data.chatId !== chatId) return;
      updateMessageInLists(data.message);
    },
    [chatId, updateMessageInLists]
  );

  const alertListener = useCallback(
    (data) => {
      if (data.chatId !== chatId) return;
      const messageForAlert = {
        content: data.message,
        sender: {
          _id: "djasdhajksdhasdsadasdas",
          name: "Admin",
        },
        chat: chatId,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, messageForAlert]);
    },
    [chatId]
  );

  const eventHandler = {
    [ALERT]: alertListener,
    [NEW_MESSAGE]: newMessagesListener,
    [MESSAGE_DELETED]: messageDeletedListener,
    [MESSAGE_EDITED]: messageEditedListener,
    [START_TYPING]: startTypingListener,
    [STOP_TYPING]: stopTypingListener,
  };

  useSocketEvents(socket, eventHandler);

  useErrors(errors);

  useEffect(() => {
    if (!composeOpen || !composeEditorRef.current) return;
    composeEditorRef.current.innerHTML = composeHtml;
  }, [composeOpen]);

  const allMessages = [...oldMessages, ...messages];
  const filteredForwardChats = (myChats.data?.chats || []).filter((chat) =>
    chat.name?.toLowerCase().includes(forwardSearch.trim().toLowerCase())
  );
  const searchResults = searchResultsData?.results || [];
  const totalSearchResults = searchResultsData?.totalResults || 0;
  const totalSearchPages = searchResultsData?.totalPages || 0;

  return chatDetails.isLoading ? (
    <Skeleton />
  ) : (
    <Fragment>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        height="8%"
        px="1rem"
        bgcolor="var(--chattu-surface-alt, #f7fbff)"
        sx={{ borderBottom: "1px solid var(--chattu-border, #dbe6ef)" }}
      >
        <Typography
          variant="body1"
          fontWeight={700}
          color="#243447"
          sx={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {chatDetails?.data?.chat?.name || "Chat"}
        </Typography>
        <Stack direction="row" alignItems="center" spacing="0.5rem">
          <Tooltip title="Search messages">
            <IconButton
              onClick={() => setSearchOpen(true)}
              sx={{
                bgcolor: "white",
                color: "var(--chattu-accent, #315f7a)",
                boxShadow: "inset 0 0 0 1px var(--chattu-border, #dbe6ef)",
                "&:hover": { bgcolor: "var(--chattu-surface-alt, #f7fbff)" },
              }}
            >
              <SearchIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button
            size="small"
            variant="outlined"
            startIcon={chatDetails?.data?.chat?.groupChat ? <InfoIcon /> : <PersonIcon />}
            onClick={() =>
              chatDetails?.data?.chat?.groupChat
                ? setGroupInfoOpen(true)
                : openProfilePanel()
            }
            sx={{
              borderColor: "var(--chattu-primary-hover, #9abbd2)",
              color: "var(--chattu-accent, #315f7a)",
              bgcolor: "white",
              whiteSpace: "nowrap",
            }}
          >
            {chatDetails?.data?.chat?.groupChat ? "Group Info" : "View Profile"}
          </Button>
        </Stack>
      </Stack>
      <Stack
        ref={containerRef}
        boxSizing={"border-box"}
        padding={"1rem"}
        spacing={"1rem"}
        bgcolor={grayColor}
        height={isComposerExpanded ? "70%" : "76%"}
        sx={{
          overflowX: "hidden",
          overflowY: "auto",
        }}
      >
        {allMessages.map((i) => (
          <MessageComponent
            key={i._id}
            message={i}
            user={user}
            groupCreatorId={groupCreatorId}
            groupAdminIds={groupAdminIds}
            canManageGroup={canManageGroup}
            currentUserId={user?._id}
            onReply={handleReply}
            onForward={handleForward}
            onEdit={handleEdit}
            messageRef={(node) => setMessageRef(i._id, node)}
            highlighted={normalizeId(i._id) === activeSearchMessageId}
          />
        ))}

        {userTyping && <TypingLoader />}

        <div ref={bottomRef} />
      </Stack>

      <form
        style={{
          height: isComposerExpanded ? "22%" : "16%",
          backgroundColor: "var(--chattu-surface-alt, #f7fbff)",
        }}
        onSubmit={submitHandler}
      >
        <Stack
          direction={"column"}
          height={"100%"}
          padding={isComposerExpanded ? "0.5rem 1rem 1rem" : "1rem"}
          justifyContent={"center"}
          position={"relative"}
          spacing={isComposerExpanded ? "0.5rem" : 0}
        >
          {replyingTo && (
            <Box
              sx={{
                alignSelf: "stretch",
                bgcolor: "white",
                borderLeft: "3px solid var(--chattu-accent, #315f7a)",
                borderRadius: "0.45rem",
                px: "0.75rem",
                py: "0.45rem",
                boxShadow: "inset 0 0 0 1px var(--chattu-border, #dbe6ef)",
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box minWidth={0}>
                  <Typography variant="caption" fontWeight={700} color="#315f7a">
                    Replying to {replyingTo.sender?.name || "message"}
                  </Typography>
                  <Typography
                    component="div"
                    variant="body2"
                  >
                    <RichMessagePreview
                      content={getMessagePreviewText(replyingTo)}
                      deleted={replyingTo.deleted}
                      lineClamp={1}
                    />
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => setReplyingTo(null)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Box>
          )}

          {editingMessage && (
            <Box
              sx={{
                alignSelf: "stretch",
                bgcolor: "white",
                borderLeft: "3px solid var(--chattu-accent, #315f7a)",
                borderRadius: "0.45rem",
                px: "0.75rem",
                py: "0.45rem",
                boxShadow: "inset 0 0 0 1px var(--chattu-border, #dbe6ef)",
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box minWidth={0}>
                  <Typography variant="caption" fontWeight={700} color="#315f7a">
                    Editing message
                  </Typography>
                  <RichMessagePreview
                    content={getMessagePreviewText(editingMessage)}
                    deleted={editingMessage.deleted}
                    lineClamp={1}
                  />
                </Box>
                <IconButton size="small" onClick={cancelEdit}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Box>
          )}

          <Stack
            direction="row"
            alignItems="center"
            width="100%"
            height={isComposerExpanded ? "5rem" : "100%"}
          >
            <IconButton
              sx={{
                position: "absolute",
                left: "1.5rem",
                rotate: "30deg",
                zIndex: 1,
              }}
              onClick={handleFileOpen}
            >
              <AttachFileIcon />
            </IconButton>

            <InputBox
              ref={inputRef}
              rows={3}
              placeholder={editingMessage ? "Edit your message..." : "Type Message Here..."}
              value={message}
              onChange={messageOnChange}
              onKeyDown={inputKeyDownHandler}
              disabled={isEditing}
            />

            {mentionSuggestions.length > 0 && (
              <Stack
                position="absolute"
                left="4rem"
                bottom={isComposerExpanded ? "6rem" : "6.4rem"}
                bgcolor="white"
                border="1px solid var(--chattu-border, #dbe6ef)"
                borderRadius="0.5rem"
                boxShadow="0 6px 24px rgba(16, 42, 67, 0.16)"
                zIndex={5}
                minWidth="12rem"
              >
                {mentionSuggestions.map((member) => (
                  <Button
                    key={member._id}
                    onClick={() => selectMention(member)}
                    sx={{ justifyContent: "flex-start", textTransform: "none" }}
                  >
                    @{member.name}
                  </Button>
                ))}
              </Stack>
            )}

            <Tooltip title="Compose long message">
              <IconButton
                type="button"
                onClick={openCompose}
                disabled={isEditing}
                sx={{
                  bgcolor: "white",
                  color: "var(--chattu-accent, #315f7a)",
                  marginLeft: "0.75rem",
                  boxShadow: "inset 0 0 0 1px var(--chattu-border, #dbe6ef)",
                  "&:hover": {
                    bgcolor: "var(--chattu-surface-alt, #f7fbff)",
                  },
                }}
              >
                <OpenInFullIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <IconButton
              type="submit"
              disabled={isEditing}
              sx={{
                rotate: "-30deg",
                bgcolor: orange,
                color: "var(--chattu-primary-text, #102a43)",
                marginLeft: "1rem",
                padding: "0.5rem",
                "&:hover": {
                  bgcolor: "var(--chattu-primary-hover, #9abbd2)",
                },
              }}
            >
              <SendIcon />
            </IconButton>
          </Stack>
        </Stack>
      </form>

      <Dialog
        open={composeOpen}
        onClose={closeCompose}
        fullWidth
        maxWidth="md"
        PaperProps={{
          sx: {
            height: { xs: "92vh", md: "78vh" },
            borderRadius: "0.75rem",
          },
        }}
      >
        <DialogTitle sx={{ pr: "3rem" }}>
          {editingMessage ? "Compose edited message" : "Compose message"}
        </DialogTitle>
        <IconButton
          onClick={closeCompose}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
        <DialogContent
          dividers
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            minHeight: 0,
          }}
        >
          <Stack direction="row" spacing="0.35rem" flexWrap="wrap">
            <Tooltip title="Bold">
              <IconButton onClick={() => runComposeCommand("bold")}>
                <FormatBoldIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Italic">
              <IconButton onClick={() => runComposeCommand("italic")}>
                <FormatItalicIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Underline">
              <IconButton onClick={() => runComposeCommand("underline")}>
                <FormatUnderlinedIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Bullet list">
              <IconButton onClick={() => runComposeCommand("insertUnorderedList")}>
                <FormatListBulletedIcon />
              </IconButton>
            </Tooltip>
            <Divider orientation="vertical" flexItem />
            <Tooltip title="Align left">
              <IconButton onClick={() => runComposeCommand("justifyLeft")}>
                <FormatAlignLeftIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Align center">
              <IconButton onClick={() => runComposeCommand("justifyCenter")}>
                <FormatAlignCenterIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Align right">
              <IconButton onClick={() => runComposeCommand("justifyRight")}>
                <FormatAlignRightIcon />
              </IconButton>
            </Tooltip>
          </Stack>

          <Box
            ref={composeEditorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => setComposeHtml(event.currentTarget.innerHTML)}
            sx={{
              flex: 1,
              minHeight: "18rem",
              overflow: "auto",
              borderRadius: "0.65rem",
              border: "1px solid var(--chattu-border, #dbe6ef)",
              bgcolor: "white",
              p: "1rem",
              lineHeight: 1.6,
              whiteSpace: "pre-wrap",
              outline: "none",
              "&:focus": {
                boxShadow: "0 0 0 2px rgba(49, 95, 122, 0.18)",
              },
              "& p": { margin: "0 0 0.8rem" },
              "& ul, & ol": { margin: "0.5rem 0 0.5rem 1.35rem" },
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeCompose}>Cancel</Button>
          <Button variant="contained" startIcon={<SendIcon />} onClick={sendComposeMessage}>
            Send
          </Button>
        </DialogActions>
      </Dialog>

      <FileMenu anchorE1={fileMenuAnchor} chatId={chatId} />

      <Drawer
        anchor="right"
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 390 },
            maxWidth: "100vw",
            bgcolor: "var(--chattu-surface, #ffffff)",
          },
        }}
      >
        <Stack height="100%" minHeight={0}>
          <Stack
            direction="row"
            alignItems="center"
            spacing="0.75rem"
            px="1rem"
            py="0.85rem"
            sx={{ borderBottom: "1px solid var(--chattu-border, #dbe6ef)" }}
          >
            <IconButton onClick={() => setSearchOpen(false)}>
              <CloseIcon />
            </IconButton>
            <Typography fontWeight={700} flex={1}>
              Search messages
            </Typography>
            {isJumpingToMessage && <CircularProgress size={20} />}
          </Stack>

          <Box px="1rem" py="0.85rem">
            <TextField
              autoFocus
              size="small"
              fullWidth
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search in this chat"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
                endAdornment: searchQuery ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setSearchQuery("")}>
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              }}
            />
          </Box>

          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            px="1rem"
            pb="0.65rem"
          >
            <Typography variant="caption" color="text.secondary">
              {trimmedSearchQuery
                ? `${totalSearchResults} result${totalSearchResults === 1 ? "" : "s"}`
                : "Type a keyword to search messages"}
            </Typography>
            <Stack direction="row" spacing="0.25rem">
              <Tooltip title="Previous results">
                <span>
                  <IconButton
                    size="small"
                    disabled={searchPage <= 1 || isSearching}
                    onClick={() => setSearchPage((prev) => Math.max(prev - 1, 1))}
                  >
                    <ArrowBackIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Next results">
                <span>
                  <IconButton
                    size="small"
                    disabled={
                      !totalSearchPages ||
                      searchPage >= totalSearchPages ||
                      isSearching
                    }
                    onClick={() =>
                      setSearchPage((prev) =>
                        totalSearchPages ? Math.min(prev + 1, totalSearchPages) : prev
                      )
                    }
                  >
                    <ArrowForwardIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </Stack>
          </Stack>

          <Divider />

          <Box flex={1} minHeight={0} overflow="auto">
            {isSearching && (
              <Stack alignItems="center" justifyContent="center" py="2rem">
                <CircularProgress size={28} />
              </Stack>
            )}

            {!isSearching && trimmedSearchQuery && searchResults.length === 0 && (
              <Stack alignItems="center" textAlign="center" px="2rem" py="3rem" spacing="0.75rem">
                <SearchOffIcon color="disabled" />
                <Typography color="text.secondary">No matching messages found</Typography>
              </Stack>
            )}

            {!trimmedSearchQuery && (
              <Stack alignItems="center" textAlign="center" px="2rem" py="3rem" spacing="0.75rem">
                <SearchIcon color="disabled" />
                <Typography color="text.secondary">
                  Search by text to find who sent a message and when.
                </Typography>
              </Stack>
            )}

            <List disablePadding>
              {!isSearching &&
                searchResults.map((result) => {
                  const preview =
                    result.preview ||
                    getNodeText(result.content || "") ||
                    "Message";

                  return (
                    <ListItemButton
                      key={result._id}
                      alignItems="flex-start"
                      onClick={() => jumpToSearchResult(result)}
                      sx={{
                        py: "0.85rem",
                        borderBottom: "1px solid var(--chattu-border, #dbe6ef)",
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: "2.25rem", pt: "0.2rem" }}>
                        <SearchIcon fontSize="small" color="primary" />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Stack direction="row" alignItems="center" spacing="0.5rem">
                            <Typography fontWeight={700} noWrap flex={1}>
                              {result.sender?.name || "Unknown"}
                            </Typography>
                            <Stack direction="row" alignItems="center" spacing="0.2rem">
                              <AccessTimeIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                              <MessageTimestamp value={result.createdAt} />
                            </Stack>
                          </Stack>
                        }
                        secondary={
                          <RichMessagePreview
                            content={preview}
                            lineClamp={2}
                          />
                        }
                      />
                    </ListItemButton>
                  );
                })}
            </List>
          </Box>
        </Stack>
      </Drawer>

      <Dialog
        open={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ pr: "3rem" }}>
          {chatDetails?.data?.chat?.name || "Group"} Info
        </DialogTitle>
        <IconButton
          onClick={() => setGroupInfoOpen(false)}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
        <DialogContent dividers>
          {groupCreator && (
            <Box
              sx={{
                mb: "1rem",
                p: "0.75rem",
                borderRadius: "0.5rem",
                bgcolor: "var(--chattu-surface-alt, #f7fbff)",
                boxShadow: "inset 0 0 0 1px var(--chattu-border, #dbe6ef)",
              }}
            >
              <Stack direction="row" alignItems="center" spacing="0.75rem">
                <AdminPanelSettingsIcon color="primary" />
                <Box minWidth={0}>
                  <Typography variant="caption" color="text.secondary">
                    Group Creator/Admin
                  </Typography>
                  <Typography fontWeight={700} noWrap>
                    {groupCreator.name}
                  </Typography>
                </Box>
              </Stack>
            </Box>
          )}

          <Typography variant="subtitle2" mb="0.5rem">
            Members ({members.length})
          </Typography>
          <List sx={{ maxHeight: "20rem", overflow: "auto" }}>
            {members.map((member) => {
              const memberIsCreator =
                member._id?.toString() === groupCreatorId?.toString();

              return (
                <ListItemButton key={member._id} dense>
                  <ListItemIcon sx={{ minWidth: "2rem" }}>
                    <PersonIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={member.name}
                    secondary={
                      memberIsCreator
                        ? "Group Creator"
                        : groupAdminIds.includes(member._id?.toString())
                        ? "Group Admin"
                        : "Member"
                    }
                    primaryTypographyProps={{ noWrap: true }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(messageToForward)}
        onClose={closeForwardDialog}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ pr: "3rem" }}>Forward message</DialogTitle>
        <IconButton
          onClick={closeForwardDialog}
          disabled={isForwarding}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
        <DialogContent dividers>
          <Box
            sx={{
              borderLeft: "3px solid var(--chattu-accent, #315f7a)",
              bgcolor: "var(--chattu-surface-alt, #f7fbff)",
              borderRadius: "0.45rem",
              px: "0.75rem",
              py: "0.55rem",
              mb: "1rem",
            }}
          >
            <Typography variant="caption" fontWeight={700} color="#315f7a">
              Selected message
            </Typography>
            <RichMessagePreview
              content={getMessagePreviewText(messageToForward)}
              deleted={messageToForward?.deleted}
              lineClamp={2}
            />
          </Box>

          <TextField
            size="small"
            fullWidth
            value={forwardSearch}
            onChange={(e) => setForwardSearch(e.target.value)}
            placeholder="Search people or groups"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />

          <List sx={{ maxHeight: "18rem", overflow: "auto", mt: "0.75rem" }}>
            {filteredForwardChats.map((chat) => {
              const selected = selectedForwardChatIds.includes(chat._id);

              return (
                <ListItemButton
                  key={chat._id}
                  onClick={() => toggleForwardChat(chat._id)}
                  dense
                >
                  <ListItemIcon sx={{ minWidth: "2.25rem" }}>
                    <Checkbox edge="start" checked={selected} tabIndex={-1} />
                  </ListItemIcon>
                  <ListItemIcon sx={{ minWidth: "2rem" }}>
                    {chat.groupChat ? <GroupIcon /> : <PersonIcon />}
                  </ListItemIcon>
                  <ListItemText
                    primary={chat.name}
                    secondary={chat.groupChat ? "Group" : "Friend"}
                    primaryTypographyProps={{ noWrap: true }}
                  />
                </ListItemButton>
              );
            })}

            {!myChats.isLoading && filteredForwardChats.length === 0 && (
              <Typography textAlign="center" color="text.secondary" py="1rem">
                No chats found
              </Typography>
            )}
          </List>
        </DialogContent>
        <Divider />
        <DialogActions>
          <Button onClick={closeForwardDialog} disabled={isForwarding}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={submitForward}
            disabled={isForwarding || selectedForwardChatIds.length === 0}
          >
            Forward
          </Button>
        </DialogActions>
      </Dialog>
    </Fragment>
  );
};

export default AppLayout()(Chat);
