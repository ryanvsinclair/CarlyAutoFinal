"use client";

import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { User } from "@/types";
import { useRouter } from "next/navigation";
import { savedVehiclesAPI } from "@/lib/api/saved-vehicles";

type AuthState = {
  user: User | null;
  isLoading: boolean;
  isLoggedOut: boolean;
  isBuyer: boolean;
  isDealer: boolean;
  isDealerApproved: boolean;
  savedVehicleIds: Set<string>;
  saveVehicle: (vehicleId: string) => Promise<void>;
  unsaveVehicle: (vehicleId: string) => Promise<void>;
  isSaved: (vehicleId: string) => boolean;
  login: (email: string, password: string, role: "buyer" | "dealer") => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true); // Start as loading
  const [savedVehicleIds, setSavedVehicleIds] = useState<Set<string>>(new Set());

  const router = useRouter();
  
  // Check for existing session on mount
  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch('/api/auth/session', {
          credentials: 'include',
        });
        
        if (response.ok) {
          const { user: sessionUser } = await response.json();
          if (sessionUser) {
            setUser({
              id: sessionUser.id,
              email: sessionUser.email,
              name: sessionUser.name || sessionUser.email.split('@')[0],
              role: sessionUser.role,
              verified: sessionUser.verified,
              createdAt: new Date().toISOString(),
              dealerStatus: sessionUser.dealerStatus,
            });
          }
        }
      } catch (error) {
        console.error('Session check failed:', error);
      } finally {
        setIsLoading(false);
      }
    }
    
    checkSession();
  }, []);

  // Load saved vehicles when user logs in
  useEffect(() => {
    if (user && user.role === "buyer") {
      savedVehiclesAPI.getSavedVehicleIds(user.id).then((ids) => {
        setSavedVehicleIds(new Set(ids));
      });
    } else {
      setSavedVehicleIds(new Set());
    }
  }, [user]);

  const login = async (email: string, password: string, role: "buyer" | "dealer") => {
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Login failed');
      }
      
      const { user } = await response.json();
      
      setUser({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        verified: user.verified,
        createdAt: new Date().toISOString(),
        dealerStatus: user.dealerStatus,
      });
      
      setIsLoading(false);
      
      // Role-aware redirect after authentication
      if (role === "dealer" && user.dealerStatus === "approved") {
        router.push("/dealer");
      } else if (role === "dealer" && user.dealerStatus === "pending") {
        router.push("/auth/dealer/pending");
      } else if (role === "buyer") {
        router.push("/buyer");
      }
    } catch (error) {
      setIsLoading(false);
      console.error('Login failed:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      setSavedVehicleIds(new Set());
      router.push('/explore');
    }
  };

  const saveVehicle = async (vehicleId: string) => {
    if (!user || user.role !== "buyer") {
      throw new Error("Only buyers can save vehicles");
    }

    try {
      await savedVehiclesAPI.saveVehicle(user.id, vehicleId);
      setSavedVehicleIds(prev => new Set([...prev, vehicleId]));
    } catch (error) {
      console.error("Failed to save vehicle:", error);
      throw error;
    }
  };

  const unsaveVehicle = async (vehicleId: string) => {
    if (!user || user.role !== "buyer") {
      throw new Error("Only buyers can unsave vehicles");
    }

    try {
      await savedVehiclesAPI.unsaveVehicle(user.id, vehicleId);
      setSavedVehicleIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(vehicleId);
        return newSet;
      });
    } catch (error) {
      console.error("Failed to unsave vehicle:", error);
      throw error;
    }
  };

  const isSaved = (vehicleId: string): boolean => {
    return savedVehicleIds.has(vehicleId);
  };

  const isLoggedOut = !user;
  const isBuyer = user?.role === "buyer";
  const isDealer = user?.role === "dealer";
  const isDealerApproved = user?.role === "dealer" && user?.dealerStatus === "approved";

  return (
    <AuthContext.Provider value={{ 
      user, 
      isLoading, 
      isLoggedOut, 
      isBuyer, 
      isDealer, 
      isDealerApproved, 
      savedVehicleIds,
      saveVehicle,
      unsaveVehicle,
      isSaved,
      login, 
      logout 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
