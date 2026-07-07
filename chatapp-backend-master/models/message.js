import mongoose, { Schema, model, Types } from "mongoose";

const schema = new Schema(
  {
    content: String,

    attachments: [
      {
        public_id: {
          type: String,
          required: false,
        },
        url: {
          type: String,
          required: true,
        },
        original_name: String,
        extension: String,
        mimetype: String,
        bytes: Number,
        resource_type: String,
        file_type: String,
        storage_provider: String,
      },
    ],
    replyTo: {
      message: {
        type: Types.ObjectId,
        ref: "Message",
      },
      content: String,
      attachments: [
        {
          original_name: String,
          file_type: String,
        },
      ],
      sender: {
        user: {
          type: Types.ObjectId,
          ref: "User",
        },
        name: String,
      },
      deleted: {
        type: Boolean,
        default: false,
      },
    },
    forwarded: {
      type: Boolean,
      default: false,
    },
    edited: {
      type: Boolean,
      default: false,
    },
    editedAt: Date,

    sender: {
      type: Types.ObjectId,
      ref: "User",
      required: false,
    },
    mentions: [
      {
        user: {
          type: Types.ObjectId,
          ref: "User",
        },
        name: String,
      },
    ],
    deleted: {
      type: Boolean,
      default: false,
    },
    deletedBy: {
      type: Types.ObjectId,
      ref: "User",
    },
    deletedAt: Date,
    system: {
      type: Boolean,
      default: false,
    },
    chat: {
      type: Types.ObjectId,
      ref: "Chat",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

schema.index({ chat: 1, createdAt: -1 });
schema.index({ chat: 1, content: "text" });

export const Message = mongoose.models.Message || model("Message", schema);
