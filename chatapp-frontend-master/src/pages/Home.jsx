import AppLayout from "../components/layout/AppLayout";
import {
  Box,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  Campaign as CampaignIcon,
  DoneAll as DoneAllIcon,
  PushPin as PushPinIcon,
  TipsAndUpdates as TipsAndUpdatesIcon,
} from "@mui/icons-material";
import axios from "axios";
import moment from "moment";
import { useEffect, useState } from "react";
import { grayColor } from "../constants/color";
import { server } from "../constants/config";

const Home = () => {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        const { data } = await axios.get(
          `${server}/api/v1/user/announcements`,
          { withCredentials: true }
        );
        setEnabled(true);
        setAnnouncements(data.announcements || []);
      } catch (error) {
        setAnnouncements([]);
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, []);

  useEffect(() => {
    const handleNewAnnouncement = (event) => {
      const announcement = event.detail;
      if (!announcement) return;

      setEnabled(true);
      setAnnouncements((prev) => {
        if (prev.some((item) => item._id === announcement._id)) return prev;
        return [{ ...announcement, read: false }, ...prev];
      });
    };

    const handleAnnouncementRead = (event) => {
      const announcementId = event.detail?.announcementId;
      if (!announcementId) return;

      setAnnouncements((prev) =>
        prev.map((announcement) =>
          announcement._id === announcementId
            ? {
                ...announcement,
                read: true,
                readAt: new Date().toISOString(),
              }
            : announcement
        )
      );
    };

    window.addEventListener("chattu:new-announcement", handleNewAnnouncement);
    window.addEventListener("chattu:announcement-read", handleAnnouncementRead);

    return () => {
      window.removeEventListener(
        "chattu:new-announcement",
        handleNewAnnouncement
      );
      window.removeEventListener(
        "chattu:announcement-read",
        handleAnnouncementRead
      );
    };
  }, []);

  return (
    <Box bgcolor={grayColor} height="100%" sx={{ overflow: "auto" }}>
      <Stack
        spacing="1.5rem"
        sx={{
          maxWidth: "56rem",
          mx: "auto",
          p: { xs: "1rem", md: "2rem" },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: { xs: "1.25rem", md: "1.75rem" },
            borderRadius: "0.75rem",
            border: "1px solid var(--chattu-border, #dbe6ef)",
            bgcolor: "white",
          }}
        >
          <Stack direction="row" alignItems="center" spacing="1rem">
            <TipsAndUpdatesIcon color="primary" />
            <Box>
              <Typography variant="h5" fontWeight={800}>
                What's New in Chat Application
              </Typography>
              <Typography color="text.secondary">
                Select a friend or group to chat, or review the latest updates below.
              </Typography>
            </Box>
          </Stack>
        </Paper>

        {loading ? (
          <Stack alignItems="center" py="3rem">
            <CircularProgress />
          </Stack>
        ) : enabled && announcements.length > 0 ? (
          <Stack spacing="1rem">
            {announcements.map((announcement) => (
              <Paper
                key={announcement._id}
                elevation={0}
                sx={{
                  p: "1rem",
                  borderRadius: "0.75rem",
                  border: "1px solid var(--chattu-border, #dbe6ef)",
                  bgcolor: announcement.pinned
                    ? "var(--chattu-surface-alt, #f7fbff)"
                    : "white",
                }}
              >
                <Stack spacing="0.75rem">
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    justifyContent="space-between"
                    spacing="0.75rem"
                  >
                    <Stack direction="row" spacing="0.75rem" alignItems="center">
                      <CampaignIcon color="primary" />
                      <Typography variant="h6" fontWeight={700}>
                        {announcement.title}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing="0.5rem" alignItems="center">
                      {announcement.pinned && (
                        <Chip
                          icon={<PushPinIcon />}
                          label="Pinned"
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      )}
                      <Chip label={announcement.category} size="small" />
                      <Chip
                        icon={announcement.read ? <DoneAllIcon /> : undefined}
                        label={announcement.read ? "Read" : "Unread"}
                        size="small"
                        color={announcement.read ? "success" : "warning"}
                        variant={announcement.read ? "outlined" : "filled"}
                      />
                    </Stack>
                  </Stack>
                  <Typography color="text.secondary" whiteSpace="pre-wrap">
                    {announcement.body}
                  </Typography>
                  <Divider />
                  <Typography variant="caption" color="text.secondary">
                    Updated {moment(announcement.updatedAt).fromNow()}
                    {announcement.readAt
                      ? ` | Read ${moment(announcement.readAt).fromNow()}`
                      : ""}
                  </Typography>
                </Stack>
              </Paper>
            ))}
          </Stack>
        ) : (
          <Paper
            elevation={0}
            sx={{
              p: "2rem",
              borderRadius: "0.75rem",
              border: "1px solid var(--chattu-border, #dbe6ef)",
              textAlign: "center",
              bgcolor: "white",
            }}
          >
            <Typography variant="h6">Select a friend to chat</Typography>
            <Typography color="text.secondary">
              New app updates and announcements will appear here when available.
            </Typography>
          </Paper>
        )}
      </Stack>
    </Box>
  );
};

export default AppLayout()(Home);
