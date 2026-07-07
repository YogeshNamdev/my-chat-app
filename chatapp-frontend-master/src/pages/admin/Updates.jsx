import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import axios from "axios";
import moment from "moment";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import AdminLayout from "../../components/layout/AdminLayout";
import { server } from "../../constants/config";

const initialForm = {
  title: "",
  body: "",
  category: "Update",
  priority: 0,
  visible: true,
  pinned: false,
};

const categories = ["Feature", "Update", "Announcement", "Maintenance", "Improvement"];

const Updates = () => {
  const [announcements, setAnnouncements] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchAnnouncements = async () => {
    try {
      const { data } = await axios.get(`${server}/api/v1/admin/announcements`, {
        withCredentials: true,
      });
      setAnnouncements(data.announcements || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to fetch updates");
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const updateForm = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const resetForm = () => {
    setForm(initialForm);
    setEditingId("");
  };

  const submitHandler = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = editingId
        ? `${server}/api/v1/admin/announcements/${editingId}`
        : `${server}/api/v1/admin/announcements`;
      const method = editingId ? "put" : "post";
      const { data } = await axios[method](url, form, { withCredentials: true });
      toast.success(data.message);
      resetForm();
      fetchAnnouncements();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to save update");
    } finally {
      setLoading(false);
    }
  };

  const editAnnouncement = (announcement) => {
    setEditingId(announcement._id);
    setForm({
      title: announcement.title,
      body: announcement.body,
      category: announcement.category,
      priority: announcement.priority,
      visible: announcement.visible,
      pinned: announcement.pinned,
    });
  };

  const quickUpdate = async (announcement, patch) => {
    try {
      const { data } = await axios.put(
        `${server}/api/v1/admin/announcements/${announcement._id}`,
        { ...announcement, ...patch },
        { withCredentials: true }
      );
      toast.success(data.message);
      fetchAnnouncements();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to update");
    }
  };

  const deleteAnnouncement = async (announcementId) => {
    try {
      const { data } = await axios.delete(
        `${server}/api/v1/admin/announcements/${announcementId}`,
        { withCredentials: true }
      );
      toast.success(data.message);
      fetchAnnouncements();
      if (editingId === announcementId) resetForm();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to delete update");
    }
  };

  return (
    <AdminLayout>
      <Container sx={{ py: "2rem" }}>
        <Typography variant="h4" fontWeight={700} mb="1.5rem">
          Homepage Updates
        </Typography>

        <Paper sx={{ p: "1.5rem", mb: "1.5rem", borderRadius: "0.75rem" }}>
          <Stack component="form" spacing="1rem" onSubmit={submitHandler}>
            <Typography variant="h6">
              {editingId ? "Edit update" : "Add new update"}
            </Typography>
            <TextField
              label="Title"
              value={form.title}
              onChange={(e) => updateForm("title", e.target.value)}
              required
            />
            <TextField
              label="Details"
              value={form.body}
              onChange={(e) => updateForm("body", e.target.value)}
              required
              multiline
              minRows={3}
            />
            <Stack direction={{ xs: "column", md: "row" }} spacing="1rem">
              <TextField
                select
                label="Category"
                value={form.category}
                onChange={(e) => updateForm("category", e.target.value)}
                sx={{ minWidth: 180 }}
              >
                {categories.map((category) => (
                  <MenuItem key={category} value={category}>
                    {category}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                type="number"
                label="Priority"
                value={form.priority}
                onChange={(e) => updateForm("priority", Number(e.target.value))}
                sx={{ maxWidth: 140 }}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={form.visible}
                    onChange={(e) => updateForm("visible", e.target.checked)}
                  />
                }
                label="Visible"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.pinned}
                    onChange={(e) => updateForm("pinned", e.target.checked)}
                  />
                }
                label="Pinned"
              />
            </Stack>
            <Stack direction="row" spacing="1rem">
              <Button type="submit" variant="contained" disabled={loading}>
                {editingId ? "Save Changes" : "Add Update"}
              </Button>
              {editingId && <Button onClick={resetForm}>Cancel</Button>}
            </Stack>
          </Stack>
        </Paper>

        <Stack spacing="1rem">
          {announcements.map((announcement) => (
            <Paper
              key={announcement._id}
              sx={{ p: "1rem", borderRadius: "0.75rem" }}
            >
              <Stack
                direction={{ xs: "column", md: "row" }}
                justifyContent="space-between"
                spacing="1rem"
              >
                <Box>
                  <Stack direction="row" spacing="0.5rem" alignItems="center">
                    <Typography fontWeight={700}>{announcement.title}</Typography>
                    {announcement.pinned && (
                      <Typography variant="caption" color="primary">
                        Pinned
                      </Typography>
                    )}
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {announcement.category} | Priority {announcement.priority} |{" "}
                    {moment(announcement.updatedAt).fromNow()}
                  </Typography>
                  <Typography mt="0.5rem">{announcement.body}</Typography>
                  {announcement.deliveryStatus && (
                    <Stack
                      direction="row"
                      spacing="0.5rem"
                      flexWrap="wrap"
                      mt="0.85rem"
                    >
                      <Chip
                        size="small"
                        label={`Delivered: ${announcement.deliveryStatus.deliveredCount}`}
                        color="info"
                        variant="outlined"
                      />
                      <Chip
                        size="small"
                        label={`Read: ${announcement.deliveryStatus.readCount}`}
                        color="success"
                        variant="outlined"
                      />
                      <Chip
                        size="small"
                        label={`Unread: ${announcement.deliveryStatus.unreadCount}`}
                        color="warning"
                        variant="outlined"
                      />
                    </Stack>
                  )}
                </Box>
                <Stack direction="row" spacing="0.5rem" alignItems="center">
                  <Switch
                    checked={announcement.visible}
                    onChange={(e) =>
                      quickUpdate(announcement, { visible: e.target.checked })
                    }
                  />
                  <Button onClick={() => editAnnouncement(announcement)}>
                    Edit
                  </Button>
                  <Button
                    color="error"
                    onClick={() => deleteAnnouncement(announcement._id)}
                  >
                    Delete
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          ))}

          {announcements.length === 0 && (
            <Paper sx={{ p: "2rem", textAlign: "center" }}>
              <Typography color="text.secondary">No updates added yet.</Typography>
            </Paper>
          )}
        </Stack>
      </Container>
    </AdminLayout>
  );
};

export default Updates;
