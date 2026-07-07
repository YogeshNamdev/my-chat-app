const THEME_STORAGE_KEY = "chattu-theme";

const themes = {
  calmBlue: {
    label: "Calm Blue",
    primary: "#7aa7c7",
    primaryHover: "#9abbd2",
    primaryText: "#102a43",
    surface: "#f5f7fb",
    surfaceAlt: "#f7fbff",
    panel: "#eef5fa",
    border: "#dbe6ef",
    incoming: "#ffffff",
    outgoing: "#d8edf7",
    selected: "#d8edf7",
    accent: "#4f8aa8",
    system: "#e7eef5",
  },
  mint: {
    label: "Soft Mint",
    primary: "#8ec7b1",
    primaryHover: "#a9d7c6",
    primaryText: "#15352b",
    surface: "#f3faf7",
    surfaceAlt: "#f8fffb",
    panel: "#edf8f3",
    border: "#d6ebe2",
    incoming: "#ffffff",
    outgoing: "#daf3e8",
    selected: "#daf3e8",
    accent: "#4f9476",
    system: "#e4f2ec",
  },
  lavender: {
    label: "Lavender",
    primary: "#aaa0d6",
    primaryHover: "#c1b9e4",
    primaryText: "#282548",
    surface: "#f7f5fb",
    surfaceAlt: "#fbfaff",
    panel: "#f1eff9",
    border: "#dfdbef",
    incoming: "#ffffff",
    outgoing: "#e8e4f7",
    selected: "#e8e4f7",
    accent: "#7568a8",
    system: "#ebe8f5",
  },
  warmSand: {
    label: "Warm Sand",
    primary: "#d6b58a",
    primaryHover: "#e3caa7",
    primaryText: "#3a2b1a",
    surface: "#fbf8f2",
    surfaceAlt: "#fffdf8",
    panel: "#f7efe3",
    border: "#eadcc8",
    incoming: "#ffffff",
    outgoing: "#f5e8d3",
    selected: "#f5e8d3",
    accent: "#9a7447",
    system: "#f0e6d7",
  },
};

const applyTheme = (themeName = "calmBlue") => {
  const theme = themes[themeName] || themes.calmBlue;
  const root = document.documentElement;

  Object.entries(theme).forEach(([key, value]) => {
    if (key !== "label") root.style.setProperty(`--chattu-${key}`, value);
  });

  localStorage.setItem(THEME_STORAGE_KEY, themeName);
};

const getSavedTheme = () =>
  localStorage.getItem(THEME_STORAGE_KEY) || "calmBlue";

export { applyTheme, getSavedTheme, themes };
