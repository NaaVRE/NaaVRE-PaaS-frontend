"use client";

import {createTheme} from "@mui/material/styles";

// Keep in sync with the colors defined in globals.css
export const theme = createTheme({
  palette: {
    primary: {
      main: '#0f4e8a',
      dark: '#00194B',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#EA5B2D',
      contrastText: '#ffffff',
    },
    success: {
      main: '#009138',
      contrastText: '#ffffff',
    },
  },
  typography: {
    fontFamily: "'Titillium Web', sans-serif",
  },
});
