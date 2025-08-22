import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface CollectionManagerProps {
  collections?: any[];
  onCollectionCreated?: () => void;
}

export function CollectionManager({ onCollectionCreated }: CollectionManagerProps) {
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    setCreating(true);
    try {
      await new Promise((r) => setTimeout(r, 300));
      onCollectionCreated?.();
    } finally {
      setCreating(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={handleCreate} disabled={creating} className="gap-2">
      <Plus className="h-3 w-3" />
      {creating ? "Creating..." : "New"}
    </Button>
  );
}