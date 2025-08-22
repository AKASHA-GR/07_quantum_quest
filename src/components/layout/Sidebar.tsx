import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileText,
  MessageSquare,
  Settings,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Plus,
  Home,
  Star,
  Clock,
  Users,
  Search,
  HardDrive
} from "lucide-react";
import { CollectionManager } from "@/components/CollectionManager";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

interface Collection {
  id: string;
  name: string;
  description: string;
  parentId: string | null;
  author: string;
  color: string;
  icon: string;
  isRoot: boolean;
  documentsCount?: number;
}

interface SidebarProps {
  collapsed: boolean;
  currentPath: string;
}

export function Sidebar({ collapsed, currentPath }: SidebarProps) {
  const location = useLocation();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);

  // Fetch collections on component mount
  useEffect(() => {
    fetchCollections();
  }, []);

  const fetchCollections = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/collections');
      if (response.ok) {
        const result = await response.json();
        const collectionsWithCounts = await Promise.all(
          result.data.map(async (collection: Collection) => {
            // Fetch document count for each collection
            const docsResponse = await fetch(`/api/collections/${collection.id}/documents`);
            const docsResult = await docsResponse.json();
            return {
              ...collection,
              documentsCount: docsResult.data?.length || 0
            };
          })
        );
        setCollections(collectionsWithCounts);
      }
    } catch (error) {
      console.error('Failed to fetch collections:', error);
      toast.error('Failed to load collections');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCollection = (collectionId: string) => {
    const newExpanded = new Set(expandedCollections);
    if (newExpanded.has(collectionId)) {
      newExpanded.delete(collectionId);
    } else {
      newExpanded.add(collectionId);
    }
    setExpandedCollections(newExpanded);
  };

  const getRootCollections = () => collections.filter(c => !c.parentId);
  const getChildCollections = (parentId: string) => collections.filter(c => c.parentId === parentId);

  const renderCollectionTree = (collections: Collection[], level: number = 0) => {
    return collections.map(collection => {
      const hasChildren = getChildCollections(collection.id).length > 0;
      const isExpanded = expandedCollections.has(collection.id);

      return (
        <div key={collection.id} style={{ marginLeft: `${level * 16}px` }}>
          <div
            className="nav-item group cursor-pointer hover-lift"
            onClick={() => toggleCollection(collection.id)}
          >
            <div className="flex items-center gap-3 flex-1">
              {hasChildren ? (
                <button className="p-1 hover:bg-accent rounded transition-colors">
                  {isExpanded ? (
                    <ChevronDown className="h-3 w-3 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                  )}
                </button>
              ) : (
                <div className="w-5 h-5" />
              )}

              <div
                className="w-4 h-4 rounded-sm"
                style={{ backgroundColor: collection.color || '#3b82f6' }}
              />

              <span className="flex-1 text-sm font-medium truncate">
                {collection.name}
              </span>

              {collection.documentsCount !== undefined && (
                <Badge variant="secondary" className="text-xs px-2 py-0.5">
                  {collection.documentsCount}
                </Badge>
              )}
            </div>
          </div>

          {isExpanded && hasChildren && (
            <div className="mt-1">
              {renderCollectionTree(getChildCollections(collection.id), level + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  const navigationItems = [
    {
      name: "Dashboard",
      href: "/",
      icon: Home,
      current: currentPath === "/"
    },
    {
      name: "File Manager",
      href: "/files",
      icon: HardDrive,
      current: currentPath === "/files"
    },
    {
      name: "Recent Documents",
      href: "/recent",
      icon: Clock,
      current: currentPath === "/recent"
    },
    {
      name: "Starred",
      href: "/starred",
      icon: Star,
      current: currentPath === "/starred"
    },
    {
      name: "Team",
      href: "/team",
      icon: Users,
      current: currentPath === "/team"
    },
    {
      name: "Comments",
      href: "/comments",
      icon: MessageSquare,
      current: currentPath === "/comments"
    },
    {
      name: "Settings",
      href: "/settings",
      icon: Settings,
      current: currentPath === "/settings"
    }
  ];

  if (collapsed) {
    return (
      <aside className="sidebar-modern w-16 border-r border-sidebar-border flex flex-col">
        <div className="flex-1 flex flex-col gap-1 p-2">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`nav-item justify-center p-2 rounded-lg transition-all duration-200 ${item.current ? 'nav-item-active' : 'hover:bg-accent'
                  }`}
                title={item.name}
              >
                <Icon className="h-5 w-5" />
              </Link>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="sidebar-modern w-64 border-r border-sidebar-border flex flex-col">
      {/* Enhanced Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-sidebar-foreground">Navigation</h2>
          <CollectionManager collections={collections} onCollectionCreated={fetchCollections} />
        </div>

        {/* Enhanced Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search collections..."
            className="w-full pl-10 pr-3 py-2 bg-background/50 border border-border/50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
          />
        </div>
      </div>

      {/* Enhanced Navigation */}
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {/* Main Navigation */}
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Quick Access
            </h3>
            <nav className="space-y-1">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`nav-item ${item.current ? 'nav-item-active' : ''
                      }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Collections Section */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Collections
              </h3>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 hover:bg-accent"
                onClick={() => {
                  // Open collection manager
                }}
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>

            {isLoading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="loading-shimmer h-8 rounded" />
                ))}
              </div>
            ) : collections.length === 0 ? (
              <div className="text-center py-4">
                <Folder className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No collections yet</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 text-xs"
                  onClick={() => {
                    // Open collection manager
                  }}
                >
                  Create Collection
                </Button>
              </div>
            ) : (
              <div className="space-y-1">
                {renderCollectionTree(getRootCollections())}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>

      {/* Enhanced Footer */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 p-2 rounded-lg bg-accent/50">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="text-xs font-medium text-primary-foreground">JD</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate">
              John Doe
            </p>
            <p className="text-xs text-muted-foreground truncate">
              john.doe@example.com
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}