import React from "react";
import { getDisplayFileUrl, isCloudinaryUrl, transformImage } from "../../lib/features";
import {
  FileOpen as FileOpenIcon,
  VisibilityOff as VisibilityOffIcon,
} from "@mui/icons-material";
import { Box, Typography } from "@mui/material";

const RenderAttachment = (file, url, attachment = {}) => {
  const filename = attachment.original_name || "Download file";
  const displayUrl = getDisplayFileUrl(url);

  if (!displayUrl) {
    return (
      <Box display="flex" alignItems="center" gap="0.5rem" maxWidth="240px">
        <VisibilityOffIcon color="disabled" />
        <Typography variant="body2" color="text.secondary">
          {isCloudinaryUrl(url)
            ? "Cloudinary file hidden by admin"
            : "File unavailable"}
        </Typography>
      </Box>
    );
  }

  switch (file) {
    case "video":
      return <video src={displayUrl} preload="none" width={"200px"} controls />;

    case "image":
      return (
        <img
          src={transformImage(displayUrl, 200)}
          alt="Attachement"
          width={"200px"}
          height={"150px"}
          style={{
            objectFit: "contain",
          }}
        />
      );

    case "audio":
      return <audio src={displayUrl} preload="none" controls />;

    default:
      return (
        <Box display="flex" alignItems="center" gap="0.5rem" maxWidth="220px">
          <FileOpenIcon />
          <Typography
            variant="body2"
            sx={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {filename}
          </Typography>
        </Box>
      );
  }
};

export default RenderAttachment;
