"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CrisisBanner } from "@/components/safety/CrisisBanner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, type CrisisResponse, type User } from "@/lib/api";
import { errorMessage } from "@/utils/axios";

export function ProfileForm({ profile }: { profile: User }) {
  const [displayName, setDisplayName] = useState(
    profile.profile?.displayName ?? ""
  );
  const [bio, setBio] = useState(profile.profile?.bio ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [crisis, setCrisis] = useState<CrisisResponse | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const result = await authApi.updateProfile({ displayName, bio });
      setCrisis(result.crisis);
      toast.success("Profile saved");
    } catch (error) {
      toast.error(errorMessage(error, "The profile was not saved"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>@{profile.username}</CardTitle>
        <CardDescription>
          Other users can see these fields. Do not write your real name.
          {profile.createdAt &&
            ` Account created on ${new Date(profile.createdAt).toLocaleDateString()}.`}
        </CardDescription>
      </CardHeader>
      {crisis && (
        <CrisisBanner crisis={crisis} onClose={() => setCrisis(null)} />
      )}
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="displayName">Display name</Label>
            <Input
              id="displayName"
              value={displayName}
              maxLength={50}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bio">Bio</Label>
            <Input
              id="bio"
              value={bio}
              maxLength={500}
              onChange={(event) => setBio(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save profile"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
