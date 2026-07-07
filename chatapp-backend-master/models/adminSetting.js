import mongoose, { Schema, model } from "mongoose";

const schema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "global",
    },
    modules: {
      reportsVisible: {
        type: Boolean,
        default: true,
      },
      announcementsVisible: {
        type: Boolean,
        default: true,
      },
    },
    media: {
      cloudinaryVisible: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

export const AdminSetting =
  mongoose.models.AdminSetting || model("AdminSetting", schema);
