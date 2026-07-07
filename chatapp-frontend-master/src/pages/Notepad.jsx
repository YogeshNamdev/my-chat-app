import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  NoteAlt as NoteAltIcon,
  PushPin as PushPinIcon,
  Save as SaveIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import axios from "axios";
import moment from "moment";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import AppLayout from "../components/layout/AppLayout";
import { grayColor } from "../constants/color";
import { server } from "../constants/config";

const blankForm = {
  title: "",
  body: "",
  pinned: false,
};

const Notepad = () => {
  const [notes, setNotes] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedNote = useMemo(
    () => notes.find((note) => note._id === selectedNoteId),
    [notes, selectedNoteId]
  );

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return notes;

    return notes.filter(
      (note) =>
        note.title.toLowerCase().includes(query) ||
        note.body.toLowerCase().includes(query)
    );
  }, [notes, search]);

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${server}/api/v1/note`, {
        withCredentials: true,
      });
      setNotes(data.notes || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to load notes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const startNewNote = () => {
    setSelectedNoteId(null);
    setForm(blankForm);
  };

  const editNote = (note) => {
    setSelectedNoteId(note._id);
    setForm({
      title: note.title,
      body: note.body,
      pinned: Boolean(note.pinned),
    });
  };

  const saveNote = async () => {
    if (!form.title.trim() || !form.body.trim()) {
      toast.error("Please add a title and note details");
      return;
    }

    setSaving(true);
    try {
      if (selectedNoteId) {
        const { data } = await axios.put(
          `${server}/api/v1/note/${selectedNoteId}`,
          form,
          { withCredentials: true }
        );
        setNotes((prev) =>
          prev.map((note) => (note._id === selectedNoteId ? data.note : note))
        );
        toast.success(data.message || "Note updated");
      } else {
        const { data } = await axios.post(`${server}/api/v1/note`, form, {
          withCredentials: true,
        });
        setNotes((prev) => [data.note, ...prev]);
        setSelectedNoteId(data.note._id);
        toast.success(data.message || "Note created");
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to save note");
    } finally {
      setSaving(false);
    }
  };

  const deleteNote = async (noteId) => {
    try {
      const { data } = await axios.delete(`${server}/api/v1/note/${noteId}`, {
        withCredentials: true,
      });
      setNotes((prev) => prev.filter((note) => note._id !== noteId));
      if (selectedNoteId === noteId) startNewNote();
      toast.success(data.message || "Note deleted");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to delete note");
    }
  };

  return (
    <Box bgcolor={grayColor} height="100%" sx={{ overflow: "auto" }}>
      <Stack
        spacing="1rem"
        sx={{
          height: "100%",
          p: { xs: "1rem", md: "1.25rem" },
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: "1rem",
            border: "1px solid var(--chattu-border, #dbe6ef)",
            borderRadius: "0.75rem",
            bgcolor: "white",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems={{ xs: "stretch", sm: "center" }}
            justifyContent="space-between"
            spacing="1rem"
          >
            <Stack direction="row" alignItems="center" spacing="0.75rem">
              <NoteAltIcon color="primary" />
              <Box>
                <Typography variant="h5" fontWeight={800}>
                  Notepad
                </Typography>
                <Typography color="text.secondary">
                  Track your daily work, reminders, and follow-up points.
                </Typography>
              </Box>
            </Stack>
            <Button variant="contained" startIcon={<AddIcon />} onClick={startNewNote}>
              New Note
            </Button>
          </Stack>
        </Paper>

        <Stack direction={{ xs: "column", md: "row" }} spacing="1rem" minHeight={0} flex={1}>
          <Paper
            elevation={0}
            sx={{
              width: { xs: "100%", md: "21rem" },
              minHeight: { xs: "18rem", md: 0 },
              border: "1px solid var(--chattu-border, #dbe6ef)",
              borderRadius: "0.75rem",
              bgcolor: "white",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Box p="0.85rem">
              <TextField
                size="small"
                fullWidth
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes"
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>
            <Divider />
            <Box flex={1} minHeight={0} overflow="auto">
              {loading ? (
                <Stack alignItems="center" py="2rem">
                  <CircularProgress />
                </Stack>
              ) : filteredNotes.length === 0 ? (
                <Stack alignItems="center" textAlign="center" p="1.5rem">
                  <Typography fontWeight={700}>No notes found</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Create your first note to keep work references handy.
                  </Typography>
                </Stack>
              ) : (
                filteredNotes.map((note) => (
                  <Box key={note._id}>
                    <Button
                      fullWidth
                      onClick={() => editNote(note)}
                      sx={{
                        display: "block",
                        textAlign: "left",
                        textTransform: "none",
                        px: "1rem",
                        py: "0.85rem",
                        borderRadius: 0,
                        bgcolor:
                          selectedNoteId === note._id
                            ? "var(--chattu-surface-alt, #f7fbff)"
                            : "transparent",
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing="0.5rem">
                        {note.pinned && <PushPinIcon sx={{ fontSize: 16 }} color="primary" />}
                        <Typography fontWeight={700} noWrap>
                          {note.title}
                        </Typography>
                      </Stack>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          mt: "0.25rem",
                        }}
                      >
                        {note.body}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Updated {moment(note.updatedAt).fromNow()}
                      </Typography>
                    </Button>
                    <Divider />
                  </Box>
                ))
              )}
            </Box>
          </Paper>

          <Paper
            elevation={0}
            sx={{
              flex: 1,
              minHeight: { xs: "28rem", md: 0 },
              border: "1px solid var(--chattu-border, #dbe6ef)",
              borderRadius: "0.75rem",
              bgcolor: "white",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" p="1rem">
              <Box minWidth={0}>
                <Typography fontWeight={800}>
                  {selectedNote ? "Edit note" : "Create note"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {selectedNote
                    ? `Created ${moment(selectedNote.createdAt).format(
                        "MMM D, YYYY h:mm A"
                      )} | Updated ${moment(selectedNote.updatedAt).format(
                        "MMM D, YYYY h:mm A"
                      )}`
                    : "Created and updated timestamps are saved automatically."}
                </Typography>
              </Box>
              {selectedNote && (
                <Tooltip title="Delete note">
                  <IconButton color="error" onClick={() => deleteNote(selectedNote._id)}>
                    <DeleteIcon />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
            <Divider />
            <Stack spacing="1rem" p="1rem" flex={1} minHeight={0}>
              <TextField
                label="Title"
                value={form.title}
                onChange={(e) => updateForm("title", e.target.value)}
                inputProps={{ maxLength: 120 }}
                fullWidth
              />
              <TextField
                label="Note details"
                value={form.body}
                onChange={(e) => updateForm("body", e.target.value)}
                multiline
                minRows={10}
                fullWidth
                sx={{ flex: 1 }}
                inputProps={{ maxLength: 10000 }}
              />
              <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ xs: "stretch", sm: "center" }}
                justifyContent="space-between"
                spacing="1rem"
              >
                <Stack direction="row" alignItems="center">
                  <Checkbox
                    checked={form.pinned}
                    onChange={(e) => updateForm("pinned", e.target.checked)}
                  />
                  <Typography>Pin this note</Typography>
                </Stack>
                <Button
                  variant="contained"
                  startIcon={selectedNote ? <EditIcon /> : <SaveIcon />}
                  disabled={saving}
                  onClick={saveNote}
                >
                  {saving ? "Saving..." : selectedNote ? "Update Note" : "Save Note"}
                </Button>
              </Stack>
            </Stack>
          </Paper>
        </Stack>
      </Stack>
    </Box>
  );
};

export default AppLayout()(Notepad);
