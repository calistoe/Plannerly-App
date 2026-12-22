import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
const KEY = 'plannerly:appearance:v1';
const ThemeContext = createContext({ dark: false, setDark: (_: boolean) => {} });
export const usePlannerlyTheme = () => useContext(ThemeContext);
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, update] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { let alive = true; AsyncStorage.getItem(KEY).then(v => { if (alive) update(v === 'dark'); }).catch(() => {}).finally(() => { if (alive) setReady(true); }); return () => { alive = false; }; }, []);
  const setDark = (v: boolean) => { update(v); AsyncStorage.setItem(KEY, v ? 'dark' : 'light').catch(() => {}); };
  useEffect(() => { if (Platform.OS === 'web' && typeof document !== 'undefined') { document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; document.body.style.backgroundColor = dark ? '#0B1423' : '#D6E8EE'; } }, [dark]);
  return <ThemeContext.Provider value={{ dark, setDark }}>{ready ? children : null}</ThemeContext.Provider>;
}
