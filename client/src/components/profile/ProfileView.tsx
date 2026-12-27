"use client";

import { useEffect, useState } from "react";
import { authApi, type User } from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { CounselorStatusCard } from "./CounselorStatusCard";
import { ProfileForm } from "./ProfileForm";

export function ProfileView() {
  const [profile, setProfile] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    authApi
      .getProfile()
      .then(setProfile)
      .catch((reason) => setError(errorMessage(reason, "Profile did not load")));
  }, []);

  if (error) {
    return (
      <p role="alert" className="p-8 text-destructive">
        {error}
      </p>
    );
  }
  if (!profile) {
    return <p className="p-8 text-muted-foreground">Loading profile...</p>;
  }

  return (
    <div className="max-w-3xl space-y-6 p-2 md:p-6">
      <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
      <ProfileForm profile={profile} />
      {profile.role === "counselor" && profile.counselorInfo && (
        <CounselorStatusCard info={profile.counselorInfo} />
      )}
      <ChangePasswordForm />
    </div>
  );
}
