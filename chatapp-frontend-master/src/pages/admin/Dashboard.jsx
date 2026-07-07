import { useFetchData } from "6pp";
import {
  AdminPanelSettings as AdminPanelSettingsIcon,
  Group as GroupIcon,
  Message as MessageIcon,
  Notifications as NotificationsIcon,
  Person as PersonIcon,
} from "@mui/icons-material";
import {
  Box,
  Container,
  Paper,
  Skeleton,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import moment from "moment";
import React from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import AdminLayout from "../../components/layout/AdminLayout";
import { DoughnutChart, LineChart } from "../../components/specific/Charts";
import {
  CurveButton,
  SearchField,
} from "../../components/styles/StyledComponents";
import { matBlack } from "../../constants/color";
import { server } from "../../constants/config";
import { useErrors } from "../../hooks/hook";
import { setCloudinaryVisibility } from "../../lib/features";
import { getAdmin } from "../../redux/thunks/admin";

const Dashboard = () => {
  const dispatch = useDispatch();
  const { adminSettings } = useSelector((state) => state.auth);
  const { loading, data, error } = useFetchData(
    `${server}/api/v1/admin/stats`,
    "dashboard-stats"
  );

  const { stats } = data || {};

  useErrors([
    {
      isError: error,
      error: error,
    },
  ]);

  const toggleReportsVisibility = async (event) => {
    await updateModuleSetting({ reportsVisible: event.target.checked });
  };

  const toggleAnnouncementsVisibility = async (event) => {
    await updateModuleSetting({ announcementsVisible: event.target.checked });
  };

  const toggleCloudinaryVisibility = async (event) => {
    const cloudinaryVisible = event.target.checked;
    await updateMediaSetting({ cloudinaryVisible });
    setCloudinaryVisibility(cloudinaryVisible);
  };

  const updateModuleSetting = async (modules) => {
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/settings`,
        { modules },
        { withCredentials: true }
      );
      toast.success(data.message);
      dispatch(getAdmin());
    } catch (error) {
      toast.error(error?.response?.data?.message || "Settings update failed");
    }
  };

  const updateMediaSetting = async (media) => {
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/settings`,
        { media },
        { withCredentials: true }
      );
      toast.success(data.message);
      dispatch(getAdmin());
    } catch (error) {
      toast.error(error?.response?.data?.message || "Settings update failed");
    }
  };

  const Appbar = (
    <Paper
      elevation={3}
      sx={{ padding: "2rem", margin: "2rem 0", borderRadius: "1rem" }}
    >
      <Stack direction={"row"} alignItems={"center"} spacing={"1rem"}>
        <AdminPanelSettingsIcon sx={{ fontSize: "3rem" }} />

        <SearchField placeholder="Search..." />

        <CurveButton>Search</CurveButton>
        <Box flexGrow={1} />
        <Typography
          display={{
            xs: "none",
            lg: "block",
          }}
          color={"rgba(0,0,0,0.7)"}
          textAlign={"center"}
        >
          {moment().format("dddd, D MMMM YYYY")}
        </Typography>

        <NotificationsIcon />
      </Stack>
    </Paper>
  );

  const Widgets = (
    <Stack
      direction={{
        xs: "column",
        sm: "row",
      }}
      spacing="2rem"
      justifyContent="space-between"
      alignItems={"center"}
      margin={"2rem 0"}
    >
      <Widget title={"Users"} value={stats?.usersCount} Icon={<PersonIcon />} />
      <Widget
        title={"Chats"}
        value={stats?.totalChatsCount}
        Icon={<GroupIcon />}
      />
      <Widget
        title={"Messages"}
        value={stats?.messagesCount}
        Icon={<MessageIcon />}
      />
    </Stack>
  );

  return (
    <AdminLayout>
      {loading ? (
        <Skeleton height={"100vh"} />
      ) : (
        <Container component={"main"}>
          {Appbar}

          <Stack
            direction={{
              xs: "column",
              lg: "row",
            }}
            flexWrap={"wrap"}
            justifyContent={"center"}
            alignItems={{
              xs: "center",
              lg: "stretch",
            }}
            sx={{ gap: "2rem" }}
          >
            <Paper
              elevation={3}
              sx={{
                padding: "2rem 3.5rem",
                borderRadius: "1rem",
                width: "100%",
                maxWidth: "45rem",
              }}
            >
              <Typography margin={"2rem 0"} variant="h4">
                Last Messages
              </Typography>

              <LineChart value={stats?.messagesChart || []} />
            </Paper>

            <Paper
              elevation={3}
              sx={{
                padding: "1rem ",
                borderRadius: "1rem",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                width: { xs: "100%", sm: "50%" },
                position: "relative",
                maxWidth: "25rem",
              }}
            >
              <DoughnutChart
                labels={["Single Chats", "Group Chats"]}
                value={[
                  stats?.totalChatsCount - stats?.groupsCount || 0,
                  stats?.groupsCount || 0,
                ]}
              />

              <Stack
                position={"absolute"}
                direction={"row"}
                justifyContent={"center"}
                alignItems={"center"}
                spacing={"0.5rem"}
                width={"100%"}
                height={"100%"}
              >
                <GroupIcon /> <Typography>Vs </Typography>
                <PersonIcon />
              </Stack>
            </Paper>
          </Stack>

          {Widgets}

          <Paper
            elevation={3}
            sx={{ padding: "1.5rem 2rem", margin: "2rem 0", borderRadius: "1rem" }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Box>
                <Typography variant="h6">Admin Module Controls</Typography>
                <Typography variant="body2" color="text.secondary">
                  Backend settings for modules, homepage updates, and legacy files
                </Typography>
              </Box>
              <Stack spacing="0.5rem">
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing="1rem">
                  <Typography>Reports</Typography>
                  <Switch
                    checked={adminSettings?.modules?.reportsVisible === true}
                    onChange={toggleReportsVisibility}
                  />
                </Stack>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing="1rem">
                  <Typography>Homepage Updates</Typography>
                  <Switch
                    checked={adminSettings?.modules?.announcementsVisible === true}
                    onChange={toggleAnnouncementsVisibility}
                  />
                </Stack>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing="1rem">
                  <Box>
                    <Typography>Show Cloudinary Files</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Turn off to hide legacy Cloudinary media globally
                    </Typography>
                  </Box>
                  <Switch
                    checked={adminSettings?.media?.cloudinaryVisible !== false}
                    onChange={toggleCloudinaryVisibility}
                  />
                </Stack>
              </Stack>
            </Stack>
          </Paper>
        </Container>
      )}
    </AdminLayout>
  );
};

const Widget = ({ title, value, Icon }) => (
  <Paper
    elevation={3}
    sx={{
      padding: "2rem",
      margin: "2rem 0",
      borderRadius: "1.5rem",
      width: "20rem",
    }}
  >
    <Stack alignItems={"center"} spacing={"1rem"}>
      <Typography
        sx={{
          color: "rgba(0,0,0,0.7)",
          borderRadius: "50%",
          border: `5px solid ${matBlack}`,
          width: "5rem",
          height: "5rem",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {value}
      </Typography>
      <Stack direction={"row"} spacing={"1rem"} alignItems={"center"}>
        {Icon}
        <Typography>{title}</Typography>
      </Stack>
    </Stack>
  </Paper>
);

export default Dashboard;
