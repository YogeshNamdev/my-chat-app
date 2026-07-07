import React from "react";
import { Tooltip, Typography } from "@mui/material";
import {
  formatMessageTimestamp,
  formatMessageTimestampTooltip,
} from "../../lib/features";

// eslint-disable-next-line react/prop-types
const MessageTimestamp = ({ value, edited = false }) => {
  const [now, setNow] = React.useState(Date.now());

  React.useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(intervalId);
  }, []);

  const label = formatMessageTimestamp(value, now);
  if (!label) return null;

  return (
    <Tooltip title={formatMessageTimestampTooltip(value)} arrow>
      <Typography
        component="span"
        variant="caption"
        color="text.secondary"
        sx={{ cursor: "help" }}
      >
        {label}
        {edited && " - Edited"}
      </Typography>
    </Tooltip>
  );
};

export default MessageTimestamp;
