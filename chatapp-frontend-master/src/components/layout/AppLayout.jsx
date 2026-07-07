import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Fade,
  Grid,
  IconButton,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import {
  NEW_MESSAGE_ALERT,
  NEW_ANNOUNCEMENT,
  NEW_REQUEST,
  ONLINE_USERS,
  REFETCH_CHATS,
} from "../../constants/events";
import { useErrors, useSocketEvents } from "../../hooks/hook";
import { getOrSaveFromStorage } from "../../lib/features";
import api, {
  useMarkAnnouncementReadMutation,
  useMyChatsQuery,
  usePendingAnnouncementsQuery,
  usePublicProfileQuery,
} from "../../redux/api/api";
import {
  incrementNotification,
  setNotificationCount,
  setNewMessagesAlert,
} from "../../redux/reducers/chat";
import {
  setIsDeleteMenu,
  setIsMobile,
  setSelectedDeleteChat,
} from "../../redux/reducers/misc";
import { getSocket } from "../../socket";
import DeleteChatMenu from "../dialogs/DeleteChatMenu";
import Title from "../shared/Title";
import ChatList from "../specific/ChatList";
import Profile from "../specific/Profile";
import Header from "./Header";
import toast from "react-hot-toast";
import {
  Campaign as CampaignIcon,
  Close as CloseIcon,
  Home as HomeIcon,
} from "@mui/icons-material";

const PINNED_CHATS_STORAGE_KEY = "PINNED_CHATS";
const RECENT_CHATS_STORAGE_KEY = "RECENT_CHAT_ORDER";
const ANNOUNCEMENT_SOUND_URL = "/sounds/announcement.mp3";

const playFallbackAnnouncementTone = () => {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  try {
    const audioContext = new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(660, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      880,
      audioContext.currentTime + 0.12
    );

    gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.08,
      audioContext.currentTime + 0.02
    );
    gainNode.gain.exponentialRampToValueAtTime(
      0.0001,
      audioContext.currentTime + 0.45
    );

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.45);
    oscillator.onended = () => audioContext.close();
  } catch {
    // Browser autoplay policies can block audio until the user interacts.
  }
};

const prepareAnnouncementSound = (audioRef) => {
  if (!audioRef.current) {
    audioRef.current = new Audio(ANNOUNCEMENT_SOUND_URL);
    audioRef.current.preload = "auto";
    audioRef.current.volume = 0.45;
  }

  audioRef.current.load();
};

const playAnnouncementSound = async (audioRef) => {
  if (!audioRef.current) prepareAnnouncementSound(audioRef);

  try {
    const audio = audioRef.current;
    audio.pause();
    audio.currentTime = 0;
    await audio.play();
  } catch {
    playFallbackAnnouncementTone();
  }
};

const AppFooter = () => (
  <Box
    component="footer"
    sx={{
      height: "2rem",
      px: { xs: "0.75rem", sm: "1.25rem" },
      bgcolor: "var(--chattu-surface-alt, #f7fbff)",
      borderTop: "1px solid var(--chattu-border, #dbe6ef)",
      color: "var(--chattu-primary-text, #263645)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={{ xs: 0, sm: 1.5 }}
      alignItems="center"
      justifyContent="center"
      sx={{
        width: "100%",
        lineHeight: 1,
        textAlign: "center",
      }}
    >
      <Typography variant="caption" fontWeight={700}>
        Chat App
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Version: v0.1
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Developed by: Yogesh Namdev
      </Typography>
    </Stack>
  </Box>
);

const AppLayout = () => (WrappedComponent) => {
  return (props) => {
    const params = useParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const socket = getSocket();

    const chatId = params.chatId;
    const deleteMenuAnchor = useRef(null);
    const announcementAudioRef = useRef(null);

    const [onlineUsers, setOnlineUsers] = useState([]);
    const [announcementQueue, setAnnouncementQueue] = useState([]);
    const [showMyProfile, setShowMyProfile] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [pinnedChatIds, setPinnedChatIds] = useState(
      () =>
        getOrSaveFromStorage({
          key: PINNED_CHATS_STORAGE_KEY,
          get: true,
        }) || []
    );
    const [recentChatIds, setRecentChatIds] = useState(
      () =>
        getOrSaveFromStorage({
          key: RECENT_CHATS_STORAGE_KEY,
          get: true,
        }) || []
    );

    const { isMobile } = useSelector((state) => state.misc);
    const { user } = useSelector((state) => state.auth);
    const { newMessagesAlert } = useSelector((state) => state.chat);

    const { isLoading, data, isError, error, refetch } = useMyChatsQuery("");
    const pendingAnnouncements = usePendingAnnouncementsQuery("");
    const [markAnnouncementRead] = useMarkAnnouncementReadMutation();
    const selectedChat = data?.chats?.find((chat) => chat._id === chatId);
    const selectedUserId =
      selectedChat && !selectedChat.groupChat ? selectedChat.members?.[0] : null;
    const { data: selectedProfile } = usePublicProfileQuery(selectedUserId, {
      skip: !selectedUserId,
    });
    const isViewingOtherProfile = Boolean(selectedProfile?.user && !showMyProfile);

    useEffect(() => {
      setShowMyProfile(false);
      setIsProfileOpen(false);
    }, [selectedUserId]);

    useErrors([{ isError, error }]);

    useEffect(() => {
      getOrSaveFromStorage({ key: NEW_MESSAGE_ALERT, value: newMessagesAlert });
    }, [newMessagesAlert]);

    useEffect(() => {
      prepareAnnouncementSound(announcementAudioRef);

      const prepareAfterInteraction = () => {
        prepareAnnouncementSound(announcementAudioRef);
      };

      window.addEventListener("pointerdown", prepareAfterInteraction, {
        once: true,
      });
      window.addEventListener("keydown", prepareAfterInteraction, {
        once: true,
      });

      return () => {
        window.removeEventListener("pointerdown", prepareAfterInteraction);
        window.removeEventListener("keydown", prepareAfterInteraction);
      };
    }, []);

    useEffect(() => {
      const pendingItems = pendingAnnouncements.data?.announcements || [];
      if (!pendingItems.length) return;

      setAnnouncementQueue((prev) => {
        const existingIds = new Set(prev.map((item) => item._id));
        const nextItems = pendingItems.filter((item) => !existingIds.has(item._id));
        return nextItems.length ? [...prev, ...nextItems] : prev;
      });

      playAnnouncementSound(announcementAudioRef);
    }, [pendingAnnouncements.data]);

    useEffect(() => {
      getOrSaveFromStorage({
        key: PINNED_CHATS_STORAGE_KEY,
        value: pinnedChatIds,
      });
    }, [pinnedChatIds]);

    useEffect(() => {
      getOrSaveFromStorage({
        key: RECENT_CHATS_STORAGE_KEY,
        value: recentChatIds,
      });
    }, [recentChatIds]);

    const handleDeleteChat = (e, chatId, groupChat) => {
      dispatch(setIsDeleteMenu(true));
      dispatch(setSelectedDeleteChat({ chatId, groupChat }));
      deleteMenuAnchor.current = e.currentTarget;
    };

    const togglePinnedChat = useCallback((selectedChatId) => {
      setPinnedChatIds((prev) =>
        prev.includes(selectedChatId)
          ? prev.filter((id) => id !== selectedChatId)
          : [...prev, selectedChatId]
      );
    }, []);

    const markChatAsRecent = useCallback((activeChatId) => {
      if (!activeChatId) return;

      setRecentChatIds((prev) => [
        activeChatId,
        ...prev.filter((id) => id !== activeChatId),
      ]);
    }, []);

    const handleMobileClose = () => dispatch(setIsMobile(false));
    const openProfilePanel = () => setIsProfileOpen(true);
    const closeProfilePanel = () => setIsProfileOpen(false);

    const newMessageAlertListener = useCallback(
      (data) => {
        markChatAsRecent(data.chatId);
        if (data.chatId === chatId) return;
        dispatch(setNewMessagesAlert({ ...data, currentUserId: user?._id }));
        if (data.mentionedUserIds?.includes(user?._id)) {
          toast.success("You were mentioned in a group chat");
        }
      },
      [chatId, dispatch, markChatAsRecent, user?._id]
    );

    const newRequestListener = useCallback((data) => {
      if (data?.count) dispatch(setNotificationCount(data.count));
      else dispatch(incrementNotification());
      dispatch(api.util.invalidateTags(["User"]));
      if (data?.request?.sender?.name) {
        toast.success(`${data.request.sender.name} sent you a friend request`);
      }
    }, [dispatch]);

    const refetchListener = useCallback(() => {
      refetch();
    }, [refetch]);

    const onlineUsersListener = useCallback((data) => {
      setOnlineUsers(data);
    }, []);

    const newAnnouncementListener = useCallback((announcement) => {
      if (!announcement) return;

      setAnnouncementQueue((prev) => {
        if (prev.some((item) => item._id === announcement._id)) return prev;
        return [...prev, { ...announcement, read: false }];
      });
      playAnnouncementSound(announcementAudioRef);

      window.dispatchEvent(
        new CustomEvent("chattu:new-announcement", { detail: announcement })
      );
    }, []);

    const closeAnnouncementPopup = async () => {
      const announcementId = announcementQueue[0]?._id;
      if (announcementId) {
        try {
          await markAnnouncementRead(announcementId).unwrap();
          window.dispatchEvent(
            new CustomEvent("chattu:announcement-read", {
              detail: { announcementId },
            })
          );
        } catch {
          toast.error("Could not mark announcement as read");
        }
      }
      setAnnouncementQueue((prev) => prev.slice(1));
    };

    const openHomeForAnnouncements = () => {
      closeAnnouncementPopup();
      navigate("/");
    };

    const eventHandlers = {
      [NEW_MESSAGE_ALERT]: newMessageAlertListener,
      [NEW_REQUEST]: newRequestListener,
      [NEW_ANNOUNCEMENT]: newAnnouncementListener,
      [REFETCH_CHATS]: refetchListener,
      [ONLINE_USERS]: onlineUsersListener,
    };

    useSocketEvents(socket, eventHandlers);

    const activeAnnouncement = announcementQueue[0];

    return (
      <>
        <Title />
        <Header />

        <Dialog
          open={Boolean(activeAnnouncement)}
          onClose={closeAnnouncementPopup}
          fullWidth
          maxWidth="sm"
          TransitionComponent={Fade}
          transitionDuration={240}
          PaperProps={{
            sx: {
              borderRadius: "0.85rem",
              overflow: "hidden",
              boxShadow: "0 24px 70px rgba(16, 42, 67, 0.28)",
            },
          }}
        >
          {activeAnnouncement && (
            <>
              <DialogTitle
                sx={{
                  pr: "3rem",
                  bgcolor: "var(--chattu-surface-alt, #f7fbff)",
                  borderBottom: "1px solid var(--chattu-border, #dbe6ef)",
                }}
              >
                <Stack direction="row" alignItems="center" spacing="0.75rem">
                  <CampaignIcon color="primary" />
                  <Box minWidth={0}>
                    <Typography variant="h6" fontWeight={800} noWrap>
                      {activeAnnouncement.title}
                    </Typography>
                    <Stack direction="row" spacing="0.5rem" mt="0.35rem">
                      <Chip
                        label={activeAnnouncement.category}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                      {activeAnnouncement.pinned && (
                        <Chip label="Pinned" size="small" />
                      )}
                      {activeAnnouncement.read === false && (
                        <Chip label="Unread" size="small" color="warning" />
                      )}
                    </Stack>
                  </Box>
                </Stack>
              </DialogTitle>
              <IconButton
                onClick={closeAnnouncementPopup}
                sx={{ position: "absolute", right: 8, top: 8 }}
              >
                <CloseIcon />
              </IconButton>
              <DialogContent dividers>
                <Typography color="text.secondary" whiteSpace="pre-wrap">
                  {activeAnnouncement.body}
                </Typography>
              </DialogContent>
              <DialogActions>
                <Button onClick={closeAnnouncementPopup}>Close</Button>
                <Button
                  variant="contained"
                  startIcon={<HomeIcon />}
                  onClick={openHomeForAnnouncements}
                >
                  View on Home
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>

        <DeleteChatMenu
          dispatch={dispatch}
          deleteMenuAnchor={deleteMenuAnchor}
        />

        {isLoading ? (
          <Skeleton />
        ) : (
          <Drawer open={isMobile} onClose={handleMobileClose}>
            <ChatList
              w="70vw"
              chats={data?.chats}
              chatId={chatId}
              handleDeleteChat={handleDeleteChat}
              newMessagesAlert={newMessagesAlert}
              onlineUsers={onlineUsers}
              pinnedChatIds={pinnedChatIds}
              recentChatIds={recentChatIds}
              onTogglePin={togglePinnedChat}
            />
          </Drawer>
        )}

        <Grid container height={"calc(100vh - 6rem)"}>
          <Grid
            item
            sm={4}
            md={3}
            sx={{
              display: { xs: "none", sm: "block" },
            }}
            height={"100%"}
          >
            {isLoading ? (
              <Skeleton />
            ) : (
              <ChatList
                chats={data?.chats}
                chatId={chatId}
                handleDeleteChat={handleDeleteChat}
                newMessagesAlert={newMessagesAlert}
                onlineUsers={onlineUsers}
                pinnedChatIds={pinnedChatIds}
                recentChatIds={recentChatIds}
                onTogglePin={togglePinnedChat}
              />
            )}
          </Grid>
          <Grid item xs={12} sm={8} md={9} height={"100%"}>
            <WrappedComponent
              {...props}
              chatId={chatId}
              user={user}
              openProfilePanel={openProfilePanel}
            />
          </Grid>

          <Drawer
            anchor="right"
            open={isProfileOpen}
            onClose={closeProfilePanel}
            PaperProps={{
              sx: {
                width: { xs: "86vw", sm: "24rem", md: "28rem" },
                p: "1rem",
                bgcolor: "var(--chattu-panel, #eef5fa)",
              },
            }}
          >
            <Profile
              user={isViewingOtherProfile ? selectedProfile.user : user}
              editable={!isViewingOtherProfile}
              title={isViewingOtherProfile ? "Profile" : "My Profile"}
              onViewMyProfile={
                isViewingOtherProfile ? () => setShowMyProfile(true) : undefined
              }
            />
          </Drawer>
        </Grid>
        <AppFooter />
      </>
    );
  };
};

export default AppLayout;
