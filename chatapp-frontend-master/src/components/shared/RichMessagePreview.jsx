import { Box, Typography } from "@mui/material";
import {
  isRichTextContent,
  sanitizeRichText,
} from "../../lib/richText";

const RichMessagePreview = ({
  content = "",
  deleted = false,
  color = "text.secondary",
  lineClamp = 2,
}) => {
  const displayContent = deleted ? "This message was deleted." : content;
  const richText = !deleted && isRichTextContent(displayContent);

  if (!displayContent) return null;

  const commonStyles = {
    color,
    overflow: "hidden",
    textOverflow: "ellipsis",
    display: "-webkit-box",
    WebkitLineClamp: lineClamp,
    WebkitBoxOrient: "vertical",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  };

  if (richText) {
    return (
      <Box
        sx={{
          ...commonStyles,
          "& p": { margin: "0 0 0.45rem" },
          "& p:last-child": { marginBottom: 0 },
          "& ul, & ol": { margin: "0.25rem 0 0.25rem 1.1rem", padding: 0 },
        }}
        dangerouslySetInnerHTML={{ __html: sanitizeRichText(displayContent) }}
      />
    );
  }

  return (
    <Typography variant="body2" sx={commonStyles}>
      {displayContent}
    </Typography>
  );
};

export default RichMessagePreview;
