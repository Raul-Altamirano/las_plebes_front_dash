import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { returnTo } from "../utils/returnTo";

export function PublicOnly({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, ready } = useAuth();
  const { search } = useLocation();

  if (!ready) return null;

  // Al iniciar sesión, este redirect corre junto con el de Login: los dos van al mismo lugar
  if (isAuthenticated) return <Navigate to={returnTo(search)} replace />;
  return <>{children}</>;
}
