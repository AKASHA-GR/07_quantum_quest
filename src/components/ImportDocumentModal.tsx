import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";

interface ImportDocumentModalProps {
  onDocumentImported?: () => void;
}

export function ImportDocumentModal({ onDocumentImported }: ImportDocumentModalProps) {
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    setImporting(true);
    try {
      await new Promise((r) => setTimeout(r, 300));
      onDocumentImported?.();
    } finally {
      setImporting(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={handleImport} disabled={importing} className="gap-2">
      <Upload className="h-4 w-4" />
      {importing ? "Importing..." : "Import"}
    </Button>
  );
}