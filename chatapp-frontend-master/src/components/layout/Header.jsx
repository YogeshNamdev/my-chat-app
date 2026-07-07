import {
  AppBar,
  Backdrop,
  Badge,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { Suspense, lazy, useState } from "react";
import { orange } from "../../constants/color";
import {
  Add as AddIcon,
  Menu as MenuIcon,
  Search as SearchIcon,
  Group as GroupIcon,
  Logout as LogoutIcon,
  Notifications as NotificationsIcon,
  NoteAlt as NoteAltIcon,
  Palette as PaletteIcon,
  Home as HomeIcon,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { server } from "../../constants/config";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { userNotExists } from "../../redux/reducers/auth";
import {
  setIsMobile,
  setIsNewGroup,
  setIsNotification,
  setIsSearch,
} from "../../redux/reducers/misc";
import { resetNotificationCount } from "../../redux/reducers/chat";
import { applyTheme, getSavedTheme, themes } from "../../lib/theme";
import { useMyGroupsQuery } from "../../redux/api/api";

const SearchDialog = lazy(() => import("../specific/Search"));
const NotifcationDialog = lazy(() => import("../specific/Notifications"));
const NewGroupDialog = lazy(() => import("../specific/NewGroup"));

const Header = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [themeAnchor, setThemeAnchor] = useState(null);
  const [selectedTheme, setSelectedTheme] = useState(getSavedTheme());

  const { isSearch, isNotification, isNewGroup } = useSelector(
    (state) => state.misc
  );
  const { notificationCount } = useSelector((state) => state.chat);
  const { user } = useSelector((state) => state.auth);
  const managedGroups = useMyGroupsQuery("");
  const canCreateGroup =
    user?.permissions?.createGroup === true || user?.role === "admin";
  const canManageGroups =
    canCreateGroup || (managedGroups.data?.groups?.length || 0) > 0;

  const handleMobile = () => dispatch(setIsMobile(true));

  const openSearch = () => dispatch(setIsSearch(true));

  const openNewGroup = () => {
    dispatch(setIsNewGroup(true));
  };

  const openNotification = () => {
    dispatch(setIsNotification(true));
    dispatch(resetNotificationCount());
  };

  const navigateToGroup = () => navigate("/groups");
  const navigateToHome = () => navigate("/");
  const navigateToNotepad = () => navigate("/notepad");
  const openThemeMenu = (event) => setThemeAnchor(event.currentTarget);
  const closeThemeMenu = () => setThemeAnchor(null);
  const changeTheme = (themeName) => {
    applyTheme(themeName);
    setSelectedTheme(themeName);
    closeThemeMenu();
    toast.success(`${themes[themeName].label} theme applied`);
  };

  const logoutHandler = async () => {
    try {
      const { data } = await axios.get(`${server}/api/v1/user/logout`, {
        withCredentials: true,
      });
      dispatch(userNotExists());
      toast.success(data.message);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Something went wrong");
    }
  };

  return (
    <>
      <Box sx={{ flexGrow: 1 }} height={"4rem"}>
        <AppBar
          position="static"
          sx={{
            bgcolor: orange,
            color: "#102a43",
            boxShadow: "0 1px 8px rgba(16, 42, 67, 0.08)",
          }}
        >
          <Toolbar>
            <Typography
              variant="h6"
              sx={{
                display: { xs: "none", sm: "block" },
              }}
            >
              ChatApp
            </Typography>

            <Box
              sx={{
                display: { xs: "block", sm: "none" },
              }}
            >
              <IconButton color="inherit" onClick={handleMobile}>
                <MenuIcon />
              </IconButton>
            </Box>
            <Box
              sx={{
                flexGrow: 1,
              }}
            />
            <Box>
              <IconBtn
                title={"Home"}
                icon={<HomeIcon />}
                onClick={navigateToHome}
              />

              <IconBtn
                title={"Notepad"}
                icon={<NoteAltIcon />}
                onClick={navigateToNotepad}
              />

              <IconBtn
                title={"Search"}
                icon={<SearchIcon />}
                onClick={openSearch}
              />

              {canCreateGroup && (
                <>
                  <IconBtn
                    title={"New Group"}
                    icon={<AddIcon />}
                    onClick={openNewGroup}
                  />
                </>
              )}

              {canManageGroups && (
                <>
                  <IconBtn
                    title={"Manage Groups"}
                    icon={<GroupIcon />}
                    onClick={navigateToGroup}
                  />
                </>
              )}

              <IconBtn
                title={"Notifications"}
                icon={<NotificationsIcon />}
                onClick={openNotification}
                value={notificationCount}
              />

              <IconBtn
                title={"Choose Theme"}
                icon={<PaletteIcon />}
                onClick={openThemeMenu}
              />

              <IconBtn
                title={"Logout"}
                icon={<LogoutIcon />}
                onClick={logoutHandler}
              />
            </Box>
          </Toolbar>
        </AppBar>
      </Box>

      <Menu
        anchorEl={themeAnchor}
        open={Boolean(themeAnchor)}
        onClose={closeThemeMenu}
      >
        {Object.entries(themes).map(([key, theme]) => (
          <MenuItem
            key={key}
            selected={selectedTheme === key}
            onClick={() => changeTheme(key)}
          >
            <Box
              sx={{
                width: "1rem",
                height: "1rem",
                borderRadius: "50%",
                bgcolor: theme.primary,
                border: `1px solid ${theme.border}`,
                mr: "0.75rem",
              }}
            />
            {theme.label}
          </MenuItem>
        ))}
      </Menu>

      {isSearch && (
        <Suspense fallback={<Backdrop open />}>
          <SearchDialog />
        </Suspense>
      )}

      {isNotification && (
        <Suspense fallback={<Backdrop open />}>
          <NotifcationDialog />
        </Suspense>
      )}

      {isNewGroup && (
        <Suspense fallback={<Backdrop open />}>
          <NewGroupDialog />
        </Suspense>
      )}
    </>
  );
};

const IconBtn = ({ title, icon, onClick, value }) => {
  return (
    <Tooltip title={title}>
      <IconButton color="inherit" size="large" onClick={onClick}>
        {value ? (
          <Badge badgeContent={value} color="error">
            {icon}
          </Badge>
        ) : (
          icon
        )}
      </IconButton>
    </Tooltip>
  );
};

export default Header;
