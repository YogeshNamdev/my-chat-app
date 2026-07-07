import mongoose, { Schema, model, Types } from "mongoose";

const schema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    owner: {
      type: Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

schema.index({ owner: 1, updatedAt: -1 });
schema.index({ owner: 1, title: "text", body: "text" });
schema.index({ title: "text", body: "text" });

export const Note = mongoose.models.Note || model("Note", schema);
