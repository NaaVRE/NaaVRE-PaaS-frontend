"use client";

import { SessionProvider } from "next-auth/react"
import {ReactNode} from "react";
import {ThemeProvider} from "@mui/material/styles";

import '@/globals.css';
import {PaasConfigProvider} from '@/context/paas-config';
import {RuntimeConfigProvider} from "@/context/runtime-config";
import {theme} from "@/lib/mui-theme";

export default function Providers({children}: { children: ReactNode }) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH;
  return (
    <ThemeProvider theme={theme}>
      <SessionProvider basePath={`${basePath}/api/auth`}>
        <RuntimeConfigProvider>
          <PaasConfigProvider>
            {children}
          </PaasConfigProvider>
        </RuntimeConfigProvider>
      </SessionProvider>
    </ThemeProvider>
  )
}
