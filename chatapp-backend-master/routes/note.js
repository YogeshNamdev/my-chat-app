import express from "express";
import {
  createNote,
  deleteNote,
  getMyNotes,
  updateNote,
} from "../controllers/note.js";
import { isAuthenticated } from "../middlewares/auth.js";
import {
  noteIdValidator,
  noteValidator,
  updateNoteValidator,
  validateHandler,
} from "../lib/validators.js";

const app = express.Router();

app.use(isAuthenticated);

app.route("/").get(getMyNotes).post(noteValidator(), validateHandler, createNote);

app
  .route("/:id")
  .put(updateNoteValidator(), validateHandler, updateNote)
  .delete(noteIdValidator(), validateHandler, deleteNote);

export default app;
