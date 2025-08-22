import { useState } from "react";
import {
  FileText,
  Upload,
  Download,
  Share,
  Bell,
  User,
  Settings,
  Building,
  LogOut,
  ChevronDown,
  Menu,
  Plus,
  X,
  Search,
  Sparkles
} from "lucide-react";
import { UserProfile } from "@/components/auth/UserProfile";
import { ActiveUsers } from "@/components/collaboration/ActiveUsers";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCreateDocument } from "@/hooks/use-api";
import { toast } from "sonner";
import { ImportDocumentModal } from "@/components/ImportDocumentModal";

interface TopNavigationProps {
  onToggleSidebar: () => void;
  sidebarCollapsed: boolean;
}

// New Document Modal Component
function NewDocumentModal({ onDocumentCreated }: { onDocumentCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    author: '',
    branch: 'main',
    status: 'draft' as 'draft' | 'review' | 'approved' | 'published',
    collaborators: 1
  });
  const createDocument = useCreateDocument();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createDocument.mutateAsync({
        title: formData.title,
        content: formData.content,
        author: formData.author,
        branch: formData.branch,
        status: formData.status,
        collaborators: formData.collaborators
      });
      setOpen(false);
      setFormData({ title: '', content: '', author: '', branch: 'main', status: 'draft' as 'draft' | 'review' | 'approved' | 'published', collaborators: 1 });
      onDocumentCreated();
    } catch (error) {
      toast.error("Failed to create document. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="btn-primary gap-2 hover-lift">
          <Plus className="h-4 w-4" />
          New Document
        </Button>
      </DialogTrigger>
      <DialogContent className="modal-content max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Create New Document</DialogTitle>
          <DialogDescription>
            Start a new document with a title and initial content.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="form-group">
            <Label htmlFor="title" className="form-label">Document Title</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Enter document title..."
              className="form-input"
              required
            />
          </div>
          <div className="form-group">
            <Label htmlFor="content" className="form-label">Initial Content</Label>
            <Textarea
              id="content"
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              placeholder="Start writing your document..."
              className="form-input min-h-[120px]"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <Label htmlFor="author" className="form-label">Author</Label>
              <Input
                id="author"
                value={formData.author}
                onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                placeholder="Your name"
                className="form-input"
                required
              />
            </div>
            <div className="form-group">
              <Label htmlFor="branch" className="form-label">Branch</Label>
              <Select value={formData.branch} onValueChange={(value) => setFormData({ ...formData, branch: value })}>
                <SelectTrigger className="form-input">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="main">Main</SelectItem>
                  <SelectItem value="develop">Develop</SelectItem>
                  <SelectItem value="feature">Feature</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="form-group">
            <Label htmlFor="status" className="form-label">Status</Label>
            <Select value={formData.status} onValueChange={(value: 'draft' | 'review' | 'approved' | 'published') => setFormData({ ...formData, status: value })}>
              <SelectTrigger className="form-input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="review">In Review</SelectItem>
                <SelectItem value="published">Published</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="btn-primary" disabled={createDocument.isPending}>
              {createDocument.isPending ? "Creating..." : "Create Document"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TopNavigation({ onToggleSidebar, sidebarCollapsed }: TopNavigationProps) {
  const [notifications] = useState(3);

  return (
    <header className="header-modern sticky top-0 z-50 h-16 bg-card/95 backdrop-blur-md border-b border-border/50 px-6 flex items-center justify-between shadow-soft">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleSidebar}
          className="lg:hidden hover:bg-accent hover-lift"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="flex items-center gap-6">
          {/* Enhanced Logo */}
          <div className="flex items-center gap-3 font-bold text-xl">
            <div className="relative">
              <FileText className="h-8 w-8 text-primary" />
              <Sparkles className="h-4 w-4 text-primary absolute -top-1 -right-1" />
            </div>
            <span className="text-gradient bg-gradient-to-r from-primary to-primary-hover bg-clip-text text-transparent">
              GitScribe Flow
            </span>
          </div>

          {/* Enhanced Search Bar */}
          <div className="hidden md:flex items-center relative">
            <Search className="absolute left-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search documents, collections..."
              className="pl-10 w-80 bg-background/50 border-border/50 focus:border-primary focus:ring-primary/20 transition-all duration-200"
            />
          </div>
        </div>
      </div>

      {/* Enhanced Primary Actions */}
      <div className="flex items-center gap-3">
        <div className="hidden md:flex items-center gap-2">
          <NewDocumentModal onDocumentCreated={() => {
            toast.success("Document created successfully!");
          }} />

          <ImportDocumentModal onDocumentImported={() => {
            toast.success("Document imported successfully!");
          }} />

          {/* Enhanced Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2 hover-lift">
                <Download className="h-4 w-4" />
                Export
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem className="gap-2">
                <FileText className="h-4 w-4" />
                Export as Markdown
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2">
                <FileText className="h-4 w-4" />
                Export as DOCX
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2">
                <FileText className="h-4 w-4" />
                Export as PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Enhanced Share Button */}
          <Button variant="outline" size="sm" className="gap-2 hover-lift">
            <Share className="h-4 w-4" />
            Share
          </Button>
        </div>

        {/* Active Users */}
        <ActiveUsers />

        {/* Enhanced Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="relative hover-lift">
              <Bell className="h-5 w-5" />
              {notifications > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0 text-xs bg-destructive text-destructive-foreground">
                  {notifications}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="p-2">
              <h4 className="font-semibold mb-2">Notifications</h4>
              <div className="space-y-2">
                <div className="p-2 rounded-lg bg-muted/50">
                  <p className="text-sm font-medium">Document shared with you</p>
                  <p className="text-xs text-muted-foreground">2 minutes ago</p>
                </div>
                <div className="p-2 rounded-lg bg-muted/50">
                  <p className="text-sm font-medium">New comment on your document</p>
                  <p className="text-xs text-muted-foreground">1 hour ago</p>
                </div>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Enhanced User Menu */}
        <UserProfile />
      </div>
    </header>
  );
}