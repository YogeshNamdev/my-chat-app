import { Skeleton, keyframes, styled } from "@mui/material";
import { Link as LinkComponent } from "react-router-dom";
import { grayColor, matBlack } from "../../constants/color";

const VisuallyHiddenInput = styled("input")({
  border: 0,
  clip: "rect(0 0 0 0)",
  height: 1,
  margin: -1,
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: 1,
});

const Link = styled(LinkComponent)`
  text-decoration: none;
  color: var(--chattu-primary-text, #263645);
  padding: 1rem;
  &:hover {
    background-color: var(--chattu-selected, rgba(122, 167, 199, 0.16));
  }
`;

const InputBox = styled("textarea")`
  width: 100%;
  height: 100%;
  min-height: 4.75rem;
  border: none;
  outline: none;
  padding: 0.9rem 3rem;
  border-radius: 1rem;
  background-color: white;
  color: var(--chattu-primary-text, #263645);
  box-shadow: inset 0 0 0 1px var(--chattu-border, #dbe6ef);
  font-size: 1rem;
  font-family: inherit;
  line-height: 1.35;
  resize: none;
  overflow-y: auto;
`;

const SearchField = styled("input")`
  padding: 1rem 2rem;
  width: 20vmax;
  border: none;
  outline: none;
  border-radius: 1.5rem;
  background-color: ${grayColor};
  font-size: 1.1rem;
`;

const CurveButton = styled("button")`
  border-radius: 1.5rem;
  padding: 1rem 2rem;
  border: none;
  outline: none;
  cursor: pointer;
  background-color: ${matBlack};
  color: white;
  font-size: 1.1rem;
  &:hover {
    background-color: rgba(0, 0, 0, 0.8);
  }
`;

const bounceAnimation = keyframes`
0% { transform: scale(1); }
50% { transform: scale(1.5); }
100% { transform: scale(1); }
`;

const BouncingSkeleton = styled(Skeleton)(() => ({
  animation: `${bounceAnimation} 1s infinite`,
}));

export {
  CurveButton,
  SearchField,
  InputBox,
  Link,
  VisuallyHiddenInput,
  BouncingSkeleton,
};
