import { AlertCircle } from "lucide-react";

interface PageSectionProps {
  title: string;
  description?: string;
  error: string | null;
  isLoading: boolean;
  children: React.ReactNode;
}

export function PageSection({
  title,
  description,
  error,
  isLoading,
  children,
}: PageSectionProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-2 text-red-600">
          <AlertCircle className="h-4 w-4" aria-hidden />
          {error}
        </p>
      )}
      {isLoading && !error && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}
      {!isLoading && children}
    </div>
  );
}
