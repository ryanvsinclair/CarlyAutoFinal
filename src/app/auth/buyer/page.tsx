"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import RoleSelection from "@/components/auth/RoleSelection";
import AuthForm from "@/components/auth/AuthForm";
import SuccessConfirmation from "@/components/auth/SuccessConfirmation";
import ProgressIndicator from "@/components/auth/ProgressIndicator";

export default function BuyerAuthPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedRole, setSelectedRole] = useState<"buyer" | "dealer" | null>(null);

  const handleRoleSelect = (role: "buyer" | "dealer") => {
    if (role === "dealer") {
      // Navigate to Dealer Access page
      router.push("/auth/dealer");
      return;
    }
    
    // Continue with buyer flow
    setSelectedRole(role);
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
    setSelectedRole(null);
  };

  const handleSubmit = async (email: string, password: string) => {
    if (!selectedRole) return;
    
    // Login function now handles role-aware redirect
    await login(email, password, selectedRole);
    setStep(3);
    
    // Brief success screen, then login redirect takes over
    setTimeout(() => {
      // Redirect already handled by AuthContext
    }, 1500);
  };

  return (
    <>
      <ProgressIndicator currentStep={step} />
      
      {step === 1 && <RoleSelection onSelectRole={handleRoleSelect} />}
      
      {step === 2 && selectedRole && (
        <AuthForm 
          role={selectedRole} 
          onSubmit={handleSubmit}
          onBack={handleBack}
        />
      )}
      
      {step === 3 && selectedRole && (
        <SuccessConfirmation role={selectedRole} />
      )}
    </>
  );
}
