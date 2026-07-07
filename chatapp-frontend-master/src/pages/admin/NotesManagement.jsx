import {
  Box,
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
import AdminLayout from "../../components/layout/AdminLayout";
import Table from "../../components/shared/Table";
import { server } from "../../constants/config";

const columns = [
  {
    field: "updatedAt",
    headerName: "Updated",
    headerClassName: "table-header",
    width: 220,
  },
  {
    field: "createdAt",
    headerName: "Created",
    headerClassName: "table-header",
    width: 220,
  },
  {
    field: "user",
    headerName: "User",
    headerClassName: "table-header",
    width: 240,
  },
  {
    field: "title",
    headerName: "Title",
    headerClassName: "table-header",
    width: 240,
  },
  {
    field: "body",
    headerName: "Note",
    headerClassName: "table-header",
    width: 460,
  },
  {
    field: "pinned",
    headerName: "Pinned",
    headerClassName: "table-header",
    width: 100,
  },
];

const initialFilters = {
  userId: "",
  search: "",
  startDate: "",
  endDate: "",
};

const NotesManagement = () => {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState([]);
  const [users, setUsers] = useState([]);

  const fetchNotes = async (nextFilters = appliedFilters) => {
    setLoading(true);
    try {
      const params = Object.fromEntries(
        Object.entries(nextFilters).filter(([, value]) => value !== "")
      );
      const { data } = await axios.get(`${server}/api/v1/admin/notes`, {
        withCredentials: true,
        params,
      });
      setNotes(data.notes || []);
      setUsers(data.users || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to load notes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes(initialFilters);
  }, []);

  const rows = useMemo(
    () =>
      notes.map((note) => ({
        id: note._id,
        updatedAt: moment(note.updatedAt).format("MMMM Do YYYY, h:mm:ss a"),
        createdAt: moment(note.createdAt).format("MMMM Do YYYY, h:mm:ss a"),
        user: note.owner
          ? `${note.owner.name} (${note.owner.employeeId || note.owner.username})`
          : "Unknown user",
        title: note.title,
        body: note.body,
        pinned: note.pinned ? "Yes" : "No",
      })),
    [notes]
  );

  const updateFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const applyFilters = () => {
    setAppliedFilters(filters);
    fetchNotes(filters);
  };

  const resetFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    fetchNotes(initialFilters);
  };

  const filtersUi = (
    <Stack spacing="1rem" mb="1rem">
      <Typography color="text.secondary">
        Admin can centrally review user notes for work tracking and references.
      </Typography>
      <Stack direction={{ xs: "column", md: "row" }} spacing="1rem">
        <TextField
          select
          size="small"
          label="User"
          value={filters.userId}
          onChange={(e) => updateFilter("userId", e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All users</MenuItem>
          {users.map((user) => (
            <MenuItem key={user._id} value={user._id}>
              {user.name} ({user.employeeId || user.username})
            </MenuItem>
          ))}
        </TextField>

        <TextField
          size="small"
          label="Search notes"
          value={filters.search}
          onChange={(e) => updateFilter("search", e.target.value)}
          sx={{ minWidth: 260 }}
        />

        <TextField
          size="small"
          label="Updated From"
          type="date"
          value={filters.startDate}
          onChange={(e) => updateFilter("startDate", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />

        <TextField
          size="small"
          label="Updated To"
          type="date"
          value={filters.endDate}
          onChange={(e) => updateFilter("endDate", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
      </Stack>
      <Stack direction="row" spacing="0.75rem">
        <Button variant="contained" onClick={applyFilters}>
          Apply
        </Button>
        <Button variant="outlined" onClick={resetFilters}>
          Reset
        </Button>
      </Stack>
    </Stack>
  );

  return (
    <AdminLayout>
      <Box minHeight="100vh">
        {loading ? (
          <Skeleton height="100vh" />
        ) : (
          <Table
            heading={`User Notes (${rows.length})`}
            columns={columns}
            rows={rows}
            rowHeight={120}
            actions={filtersUi}
          />
        )}
      </Box>
    </AdminLayout>
  );
};

export default NotesManagement;
