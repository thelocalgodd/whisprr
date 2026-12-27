"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { resourceApi, type Resource } from "@/lib/api";
import { errorMessage } from "@/utils/axios";

const isWebLink = (url?: string): url is string =>
  Boolean(url && /^https?:\/\//.test(url));

const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};

export function ResourceCard({ resource }: { resource: Resource }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { content } = resource;

  const run = async (action: () => Promise<void>) => {
    try {
      setError(null);
      await action();
    } catch (reason) {
      setError(errorMessage(reason, "The resource did not open"));
    }
  };

  const showText = () =>
    run(async () => {
      const full = await resourceApi.getResource(resource._id);
      setText(full.content?.text || "This resource has no text.");
    });

  const download = () =>
    run(async () => {
      const blob = await resourceApi.getFile(resource._id);
      saveFile(blob, content?.fileName || resource.title);
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          {resource.title}
          <Badge variant="outline">{resource.type}</Badge>
          <Badge variant="secondary">{resource.category}</Badge>
        </CardTitle>
        <CardDescription>{resource.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {text === null && (
            <Button size="sm" onClick={showText}>
              Read
            </Button>
          )}
          {isWebLink(content?.externalUrl) && (
            <Button size="sm" variant="outline" asChild>
              <a
                href={content.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open link
              </a>
            </Button>
          )}
          {content?.fileUrl && (
            <Button size="sm" variant="outline" onClick={download}>
              Download
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {text !== null && (
          <p className="text-sm whitespace-pre-wrap">{text}</p>
        )}
      </CardContent>
    </Card>
  );
}
