import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectRoute from "./components/auth/ProtectRoute";
import { LayoutLoader } from "./components/layout/Loaders";
import axios from "axios";
import { server } from "./constants/config";
import { useDispatch, useSelector } from "react-redux";
import { adminNotExists, userExists, userNotExists } from "./redux/reducers/auth";
import { Toaster } from "react-hot-toast";
import { SocketProvider } from "./socket";
import { getAdmin } from "./redux/thunks/admin";
import toast from "react-hot-toast";
import { applyTheme, getSavedTheme } from "./lib/theme";
import { setCloudinaryVisibility } from "./lib/features";

const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Chat = lazy(() => import("./pages/Chat"));
const Groups = lazy(() => import("./pages/Groups"));
const Notepad = lazy(() => import("./pages/Notepad"));
const NotFound = lazy(() => import("./pages/NotFound"));

const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const UserManagement = lazy(() => import("./pages/admin/UserManagement"));
const ChatManagement = lazy(() => import("./pages/admin/ChatManagement"));
const MessagesManagement = lazy(() =>
  import("./pages/admin/MessageManagement")
);
const NotesManagement = lazy(() => import("./pages/admin/NotesManagement"));
const Reports = lazy(() => import("./pages/admin/Reports"));
const Updates = lazy(() => import("./pages/admin/Updates"));

const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;

const App = () => {
  const { user, isAdmin, loader } = useSelector((state) => state.auth);
  const [mediaSettingsVersion, setMediaSettingsVersion] = useState(0);

  const dispatch = useDispatch();

  useEffect(() => {
    applyTheme(getSavedTheme());
  }, []);

  useEffect(() => {
    const handleMediaSettingsChange = () => {
      setMediaSettingsVersion((prev) => prev + 1);
    };

    window.addEventListener("chattu:media-settings", handleMediaSettingsChange);

    return () => {
      window.removeEventListener(
        "chattu:media-settings",
        handleMediaSettingsChange
      );
    };
  }, []);

  useEffect(() => {
    axios
      .get(`${server}/api/v1/user/me`, { withCredentials: true })
      .then(({ data }) => dispatch(userExists(data.user)))
      .catch(() => dispatch(userNotExists()));
    dispatch(getAdmin());

    const fetchPublicSettings = () => {
      axios
        .get(`${server}/api/v1/admin/settings/public`, {
          withCredentials: true,
        })
        .then(({ data }) => {
          setCloudinaryVisibility(data.settings?.media?.cloudinaryVisible !== false);
        })
        .catch(() => setCloudinaryVisibility(true));
    };

    fetchPublicSettings();
    const settingsIntervalId = setInterval(fetchPublicSettings, 30000);

    return () => clearInterval(settingsIntervalId);
  }, [dispatch]);

  useEffect(() => {
    if (!user && !isAdmin) return;

    let timerId;
    const logoutAfterIdle = async () => {
      try {
        if (user) {
          await axios.get(`${server}/api/v1/user/logout`, {
            withCredentials: true,
          });
        }
        if (isAdmin) {
          await axios.get(`${server}/api/v1/admin/logout`, {
            withCredentials: true,
          });
        }
      } finally {
        dispatch(userNotExists());
        dispatch(adminNotExists());
        toast.error("Session expired due to inactivity");
      }
    };

    const resetTimer = () => {
      clearTimeout(timerId);
      timerId = setTimeout(logoutAfterIdle, IDLE_TIMEOUT_MS);
    };

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((event) => window.addEventListener(event, resetTimer, true));
    resetTimer();

    return () => {
      clearTimeout(timerId);
      events.forEach((event) =>
        window.removeEventListener(event, resetTimer, true)
      );
    };
  }, [user, isAdmin, dispatch]);

  return loader ? (
    <LayoutLoader />
  ) : (
    <BrowserRouter>
      <Suspense fallback={<LayoutLoader />} key={mediaSettingsVersion}>
        <Routes>
          <Route
            element={
              <SocketProvider>
                <ProtectRoute user={user} />
              </SocketProvider>
            }
          >
            <Route path="/" element={<Home />} />
            <Route path="/chat/:chatId" element={<Chat />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/notepad" element={<Notepad />} />
          </Route>

          <Route
            path="/login"
            element={
              <ProtectRoute user={!user} redirect="/">
                <Login />
              </ProtectRoute>
            }
          />

          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<Dashboard />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/admin/chats" element={<ChatManagement />} />
          <Route path="/admin/messages" element={<MessagesManagement />} />
          <Route path="/admin/notes" element={<NotesManagement />} />
          <Route path="/admin/reports" element={<Reports />} />
          <Route path="/admin/updates" element={<Updates />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      <Toaster position="bottom-center" />
    </BrowserRouter>
  );
};

export default App;
