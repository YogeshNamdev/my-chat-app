import { Types } from "mongoose";
import { TryCatch } from "../middlewares/error.js";
import { Note } from "../models/note.js";
import { User } from "../models/user.js";
import { ErrorHandler } from "../utils/utility.js";

const buildTextFilter = (search = "") => {
  const query = search.toString().trim();
  if (!query) return {};

  return {
    $or: [
      { title: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { body: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
    ],
  };
};

const buildDateFilter = ({ startDate, endDate }) => {
  if (!startDate && !endDate) return {};

  const updatedAt = {};
  if (startDate) updatedAt.$gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    updatedAt.$lte = end;
  }

  return { updatedAt };
};

const getMyNotes = TryCatch(async (req, res) => {
  const { search = "" } = req.query;

  const notes = await Note.find({
    owner: req.user,
    ...buildTextFilter(search),
  })
    .sort({ pinned: -1, updatedAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    notes,
  });
});

const createNote = TryCatch(async (req, res) => {
  const { title, body, pinned = false } = req.body;

  const note = await Note.create({
    title,
    body,
    pinned,
    owner: req.user,
  });

  return res.status(201).json({
    success: true,
    message: "Note created",
    note,
  });
});

const updateNote = TryCatch(async (req, res, next) => {
  const { id } = req.params;
  const { title, body, pinned } = req.body;

  if (!Types.ObjectId.isValid(id))
    return next(new ErrorHandler("Invalid note ID", 400));

  const update = {};
  if (typeof title === "string") update.title = title;
  if (typeof body === "string") update.body = body;
  if (typeof pinned === "boolean") update.pinned = pinned;

  const note = await Note.findOneAndUpdate(
    { _id: id, owner: req.user },
    update,
    { new: true, runValidators: true }
  );

  if (!note) return next(new ErrorHandler("Note not found", 404));

  return res.status(200).json({
    success: true,
    message: "Note updated",
    note,
  });
});

const deleteNote = TryCatch(async (req, res, next) => {
  const { id } = req.params;

  if (!Types.ObjectId.isValid(id))
    return next(new ErrorHandler("Invalid note ID", 400));

  const note = await Note.findOneAndDelete({ _id: id, owner: req.user });

  if (!note) return next(new ErrorHandler("Note not found", 404));

  return res.status(200).json({
    success: true,
    message: "Note deleted",
  });
});

const getAllNotesForAdmin = TryCatch(async (req, res, next) => {
  const {
    userId = "",
    search = "",
    startDate = "",
    endDate = "",
  } = req.query;

  const filter = {
    ...buildTextFilter(search),
    ...buildDateFilter({ startDate, endDate }),
  };

  if (userId) {
    if (!Types.ObjectId.isValid(userId))
      return next(new ErrorHandler("Invalid user ID", 400));
    filter.owner = userId;
  }

  const [notes, users] = await Promise.all([
    Note.find(filter)
      .sort({ updatedAt: -1 })
      .limit(1000)
      .populate("owner", "name username employeeId")
      .lean(),
    User.find({}).select("name username employeeId active").sort({ name: 1 }).lean(),
  ]);

  return res.status(200).json({
    success: true,
    count: notes.length,
    notes,
    users,
  });
});

export {
  createNote,
  deleteNote,
  getAllNotesForAdmin,
  getMyNotes,
  updateNote,
};
