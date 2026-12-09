import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import OraSketchLayout from "./OraSketchLayout";
import LiveTeachingScreen from "./LiveTeachingScreen";
import {
  DashboardScreen,
  AIAssistantScreen,
  VisualLibraryScreen,
  ModelTrainingScreen,
  SavedSessionsScreen,
  SettingsScreen,
} from "./SecondaryScreens";

export default function OraSketchApp() {
  const [activeScreen, setActiveScreen] = useState("live");
  const [sessionSeconds, setSessionSeconds] = useState(1476); // 00:24:36
  const [isRecording, setIsRecording] = useState(true);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => setSessionSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const renderScreen = () => {
    switch (activeScreen) {
      case "dashboard":
        return <DashboardScreen onNavigate={setActiveScreen} />;
      case "live":
        return <LiveTeachingScreen key="live-overlay" initialView="overlay" />;
      case "whiteboard":
        return <LiveTeachingScreen key="live-whiteboard" initialView="whiteboard" />;
      case "assistant":
        return <AIAssistantScreen onNavigate={setActiveScreen} />;
      case "visuals":
        return <VisualLibraryScreen onNavigate={setActiveScreen} />;
      case "training":
        return <ModelTrainingScreen />;
      case "sessions":
        return <SavedSessionsScreen onNavigate={setActiveScreen} />;
      case "settings":
        return <SettingsScreen />;
      default:
        return <LiveTeachingScreen initialView="overlay" />;
    }
  };

  return (
    <OraSketchLayout
      activeScreen={activeScreen}
      onNavigate={setActiveScreen}
      sessionSeconds={sessionSeconds}
      isRecording={isRecording}
      onToggleSession={() => setIsRecording((r) => !r)}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeScreen}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          style={{ height: "100%" }}
        >
          {renderScreen()}
        </motion.div>
      </AnimatePresence>
    </OraSketchLayout>
  );
}
