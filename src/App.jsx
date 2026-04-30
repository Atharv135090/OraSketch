import React from "react";
import { Routes, Route } from "react-router-dom";
import Login from "./components/login";
import SignUp from "./components/signUp";
import ResumeDisplay from "./components/resumeDisplay";
import LandPage from "./components/landpage";
import UploadPage from "./components/uploadPage";
import ProtectedRoute from "./routeComponents/protectedRoutes";
import PublicOnlyRoute from "./routeComponents/publicOnlyRoutes";
import ProtectedLayout from "./routeComponents/protectedLayout";

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandPage />} />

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
