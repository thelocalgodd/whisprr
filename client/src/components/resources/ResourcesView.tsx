"use client";

import { useEffect, useState } from "react";
import { resourceApi, type Resource } from "@/lib/api";
import { errorMessage } from "@/utils/axios";
import { ResourceCard } from "./ResourceCard";

export function ResourcesView() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    resourceApi
      .getResources()
      .then(setResources)
      .catch((reason) => setError(errorMessage(reason, "Resources did not load")))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div className="p-2 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Resources</h1>
        <p className="text-sm text-muted-foreground">
          {resources.length} resources available
        </p>
      </div>
      {isLoading && <p className="text-muted-foreground">Loading...</p>}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!isLoading && !error && resources.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">
          No resources available.
        </p>
      )}
      <div className="flex flex-col gap-4">
        {resources.map((resource) => (
          <ResourceCard key={resource._id} resource={resource} />
        ))}
      </div>
    </div>
  );
}
