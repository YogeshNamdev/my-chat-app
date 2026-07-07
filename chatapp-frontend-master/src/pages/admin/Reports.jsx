import { useFetchData } from "6pp";
import {
  Button,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import axios from "axios";
import moment from "moment";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import AdminLayout from "../../components/layout/AdminLayout";
import Table from "../../components/shared/Table";
import { server } from "../../constants/config";
import { useErrors } from "../../hooks/hook";

const columns = [
  {
    field: "createdAt",
    headerName: "Date / Time",
    headerClassName: "table-header",
    width: 220,
  },
  {
    field: "activityType",
    headerName: "Activity",
    headerClassName: "table-header",
    width: 160,
  },
  {
    field: "chatName",
    headerName: "Chat / Group",
    headerClassName: "table-header",
    width: 220,
  },
  {
    field: "chatType",
    headerName: "Type",
    headerClassName: "table-header",
    width: 120,
  },
  {
    field: "senderName",
    headerName: "Sent By",
    headerClassName: "table-header",
    width: 180,
  },
  {
    field: "receiverNames",
    headerName: "Sent To",
    headerClassName: "table-header",
    width: 280,
  },
  {
    field: "taggedNames",
    headerName: "Tagged Users",
    headerClassName: "table-header",
    width: 240,
  },
  {
    field: "content",
    headerName: "Message",
    headerClassName: "table-header",
    width: 360,
  },
  {
    field: "extra",
    headerName: "Details",
    headerClassName: "table-header",
    width: 240,
  },
];

const initialFilters = {
  chatId: "",
  userId: "",
  taggedUserId: "",
  groupOnly: "",
  startDate: "",
  endDate: "",
};

const Reports = () => {
  const { adminSettings } = useSelector((state) => state.auth);
  const chatsFetch = useFetchData(
    `${server}/api/v1/admin/chats`,
    "report-chats"
  );
  const usersFetch = useFetchData(
    `${server}/api/v1/admin/users`,
    "report-users"
  );

  const [filters, setFilters] = useState(initialFilters);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reports, setReports] = useState([]);

  useErrors([
    { isError: chatsFetch.error, error: chatsFetch.error },
    { isError: usersFetch.error, error: usersFetch.error },
  ]);

  const chats = chatsFetch.data?.chats || [];
  const users = usersFetch.data?.users || [];

  const rows = useMemo(
    () =>
      reports.map((report) => ({
        id: report._id,
        createdAt: moment(report.createdAt).format("MMMM Do YYYY, h:mm:ss a"),
        activityType: report.activityType,
        chatName: report.chat.name,
        chatType: report.chat.groupChat ? "Group" : "Individual",
        senderName: `${report.sender.name}${
          report.sender.employeeId ? ` (${report.sender.employeeId})` : ""
        }`,
        receiverNames:
          report.receivers.map((receiver) => receiver.name).join(", ") ||
          "None",
        taggedNames:
          report.taggedUsers.map((taggedUser) => taggedUser.name).join(", ") ||
          "None",
        content: report.content || "No text content",
        extra: [
          report.forwarded ? "Forwarded" : "",
          report.repliedTo ? `Reply to ${report.repliedTo.sender}` : "",
          report.attachmentsCount
            ? `${report.attachmentsCount} attachment(s)`
            : "",
          report.deleted ? "Deleted" : "",
        ]
          .filter(Boolean)
          .join(" | "),
      })),
    [reports]
  );

  const updateFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const fetchReports = async () => {
    setLoadingReports(true);

    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== "")
      );
      const { data } = await axios.get(`${server}/api/v1/admin/reports`, {
        withCredentials: true,
        params,
      });
      setReports(data.reports || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to fetch reports");
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    if (adminSettings?.modules?.reportsVisible) fetchReports();
  }, [adminSettings?.modules?.reportsVisible]);

  if (adminSettings?.modules?.reportsVisible !== true) {
    return (
      <AdminLayout>
        <Stack alignItems="center" justifyContent="center" height="100vh">
          <Typography variant="h5">Reports module is disabled</Typography>
          <Typography color="text.secondary">
            Enable it from Dashboard admin controls.
          </Typography>
        </Stack>
      </AdminLayout>
    );
  }

  const filtersUi = (
    <Stack spacing="1rem" mb="1rem">
      <Stack direction={{ xs: "column", md: "row" }} spacing="1rem">
        <TextField
          select
          size="small"
          label="Chat / Group"
          value={filters.chatId}
          onChange={(e) => updateFilter("chatId", e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All chats</MenuItem>
          {chats.map((chat) => (
            <MenuItem key={chat._id} value={chat._id}>
              {chat.name} ({chat.groupChat ? "Group" : "Individual"})
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          size="small"
          label="User"
          value={filters.userId}
          onChange={(e) => updateFilter("userId", e.target.value)}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All users</MenuItem>
          {users.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          select
          size="small"
          label="Tagged User"
          value={filters.taggedUserId}
          onChange={(e) => updateFilter("taggedUserId", e.target.value)}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">All tagged users</MenuItem>
          {users.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      <Stack direction={{ xs: "column", md: "row" }} spacing="1rem">
        <TextField
          select
          size="small"
          label="Chat Type"
          value={filters.groupOnly}
          onChange={(e) => updateFilter("groupOnly", e.target.value)}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="">All</MenuItem>
          <MenuItem value="false">Individual only</MenuItem>
          <MenuItem value="true">Groups only</MenuItem>
        </TextField>

        <TextField
          size="small"
          label="Start Date"
          type="date"
          value={filters.startDate}
          onChange={(e) => updateFilter("startDate", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />

        <TextField
          size="small"
          label="End Date"
          type="date"
          value={filters.endDate}
          onChange={(e) => updateFilter("endDate", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />

        <Button variant="contained" onClick={fetchReports} disabled={loadingReports}>
          Generate
        </Button>
        <Button variant="outlined" onClick={() => setFilters(initialFilters)}>
          Reset
        </Button>
      </Stack>
    </Stack>
  );

  return (
    <AdminLayout>
      {chatsFetch.loading || usersFetch.loading || loadingReports ? (
        <Skeleton height={"100vh"} />
      ) : (
        <Table
          heading={`Reports (${rows.length})`}
          columns={columns}
          rows={rows}
          rowHeight={96}
          actions={filtersUi}
        />
      )}
    </AdminLayout>
  );
};

export default Reports;
