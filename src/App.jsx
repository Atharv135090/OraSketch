import React from "react";
import { Routes, Route } from "react-router-dom";
import Login from "./components/login";
import SignUp from "./components/signUp";
import ResumeDisplay from "./components/resumeDisplay";
import LandPage from "./components/landpage";
import UploadPage from "./components/uploadPage";
import Carousel from "./components/carousel";
import CardParticles from "./components/card";
import Card1 from "./components/card1";
import Car from "./components/car";
import Demo from "./components/Demo";
import OraSketchLayout from "./orasketch/OraSketchLayout";
import Dashboard from "./orasketch/pages/Dashboard";
import LiveSession from "./orasketch/pages/LiveSession";
import WhiteboardPage from "./orasketch/pages/WhiteboardPage";
import TrainingPage from "./orasketch/pages/TrainingPage";
import SessionsPage from "./orasketch/pages/SessionsPage";
import SettingsPage from "./orasketch/pages/SettingsPage";
import ProtectedRoute from "./routeComponents/protectedRoutes";
import PublicOnlyRoute from "./routeComponents/publicOnlyRoutes";
import ProtectedLayout from "./routeComponents/protectedLayout";

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandPage />} />
      <Route path="/orasketch" element={<OraSketchLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="session" element={<LiveSession />} />
        <Route path="whiteboard" element={<WhiteboardPage />} />
        <Route path="training" element={<TrainingPage />} />
        <Route path="sessions" element={<SessionsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="/demo" element={<Demo />} />
      <Route path="/carousel" element={<Carousel />} />
      <Route
        path="/card"
        element={
          <div style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
            <CardParticles
              particleSpread={10}
              speed={0.1}
              particleBaseSize={100}
              moveParticlesOnHover
              disableRotation={false}
            />
          </div>
        }
      />
      <Route
        path="/card1"
        element={
          <div style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
            <Card1 />
          </div>
        }
      />
      <Route
        path="/car"
        element={
          <div style={{ width: "100vw", height: "100vh", overflow: "hidden" }}>
            <Car />
          </div>
        }
      />

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/signup"
        element={
          <PublicOnlyRoute>
            <SignUp />
          </PublicOnlyRoute>
        }
      />

      <Route
  element={
    <ProtectedRoute>
      <ProtectedLayout />
    </ProtectedRoute>
  }
>
  <Route path="/upload" element={<UploadPage />} />
  <Route path="/resumes" element={<ResumeDisplay />} />
</Route>

    </Routes>
  );
}

export default App;
