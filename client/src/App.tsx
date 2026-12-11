import { MotionConfig } from "motion/react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Celebrations } from "./components/Celebrations";
import { Shell } from "./components/Shell";
import { ThemePop } from "./components/ThemeToggle";
import { Toasts } from "./components/Toasts";
import { Battle } from "./screens/Battle";
import { Flashcards } from "./screens/Flashcards";
import { Hall } from "./screens/Hall";
import { MapScreen } from "./screens/MapScreen";
import { QuestLog } from "./screens/QuestLog";
import { Settings } from "./screens/Settings";
import { Setup } from "./screens/Setup";
import { Title } from "./screens/Title";

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route path="/" element={<Title />} />
        <Route path="/battle/:battleId" element={<Battle />} />
        <Route element={<Shell />}>
          <Route path="/log" element={<QuestLog />} />
          <Route path="/map" element={<MapScreen />} />
          <Route path="/setup" element={<Setup />} />
          <Route path="/cards/:topicId" element={<Flashcards />} />
          <Route path="/hall" element={<Hall />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Celebrations />
      <Toasts />
      <ThemePop />
    </MotionConfig>
  );
}
