import mongoose, { Schema, model } from "mongoose";

const announcementUserStatusSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const schema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["Feature", "Update", "Announcement", "Maintenance", "Improvement"],
      default: "Update",
    },
    visible: {
      type: Boolean,
      default: true,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: Number,
      default: 0,
    },
    deliveredTo: [announcementUserStatusSchema],
    readBy: [announcementUserStatusSchema],
  },
  {
    timestamps: true,
  }
);

export const Announcement =
  mongoose.models.Announcement || model("Announcement", schema);
