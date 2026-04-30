import React from "react";
import { Navigate } from "react-router-dom";

function PublicOnlyRoute({ children }) {
  const token = localStorage.getItem("access_token");

  if (token) {
    return <Navigate to="/upload" replace />;
  }

  return children;
}

export default PublicOnlyRoute;
