// API Configuration and Service Layer
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

// API Response Types
export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}

export interface Document {
  id: string;
  title: string;
  content: string;
  lastModified: string;
  author: string;
  collaborators: number;
  branch: string;
  status: 'draft' | 'review' | 'approved' | 'published';
}

export interface Comment {
  id: string;
  author: string;
  content: string;
  timestamp: string;
  resolved: boolean;
  replies: Comment[];
}

export interface Review {
  id: string;
  title: string;
  status: 'pending' | 'approved' | 'changes-requested';
  author: string;
  createdAt: string;
  changes: number;
}

// HTTP Client with Error Handling
class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const url = `${this.baseURL}${endpoint}`;
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw new Error(`API request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Document APIs
  async getDocuments(): Promise<ApiResponse<Document[]>> {
    return this.request<Document[]>('/documents');
  }

  async getDocument(id: string): Promise<ApiResponse<Document>> {
    return this.request<Document>(`/documents/${id}`);
  }

  async createDocument(document: Omit<Document, 'id' | 'lastModified'>): Promise<ApiResponse<Document>> {
    return this.request<Document>('/documents', {
      method: 'POST',
      body: JSON.stringify(document),
    });
  }

  async updateDocument(id: string, updates: Partial<Document>): Promise<ApiResponse<Document>> {
    return this.request<Document>(`/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  // Review APIs
  async getReviews(): Promise<ApiResponse<Review[]>> {
    return this.request<Review[]>('/reviews');
  }

  async createReview(review: Omit<Review, 'id' | 'createdAt'>): Promise<ApiResponse<Review>> {
    return this.request<Review>('/reviews', {
      method: 'POST',
      body: JSON.stringify(review),
    });
  }

  // Comment APIs
  async getComments(documentId: string): Promise<ApiResponse<Comment[]>> {
    return this.request<Comment[]>(`/documents/${documentId}/comments`);
  }

  async addComment(documentId: string, comment: Omit<Comment, 'id' | 'timestamp'>): Promise<ApiResponse<Comment>> {
    return this.request<Comment>(`/documents/${documentId}/comments`, {
      method: 'POST',
      body: JSON.stringify(comment),
    });
  }
}

// Export singleton instance
export const apiClient = new ApiClient(API_BASE_URL);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class MockApiClient extends ApiClient {
  private documents: Document[];
  private reviews: Review[];

  constructor() {
    super(''); // no real base URL in mock mode
    this.documents = [
      {
        id: "1",
        title: "Project Requirements",
        content: "This document outlines the project requirements...",
        lastModified: "2 hours ago",
        author: "John Doe",
        collaborators: 3,
        branch: "main",
        status: "draft"
      },
      {
        id: "2",
        title: "API Documentation",
        content: "Complete API documentation for the project...",
        lastModified: "1 day ago",
        author: "Jane Smith",
        collaborators: 2,
        branch: "feature/auth",
        status: "review"
      }
    ];

    this.reviews = [
      {
        id: "1",
        title: "Add user authentication flow",
        status: "pending",
        author: "Jane Smith",
        createdAt: "2 hours ago",
        changes: 12
      },
      {
        id: "2",
        title: "Update API endpoints documentation",
        status: "approved",
        author: "Mike Johnson",
        createdAt: "1 day ago",
        changes: 5
      }
    ];
  }

  async getDocuments(): Promise<ApiResponse<Document[]>> {
    await sleep(300);
    return { data: this.documents, message: "ok", success: true };
  }

  async createDocument(
    doc: Omit<Document, "id" | "lastModified">
  ): Promise<ApiResponse<Document>> {
    await sleep(300);
    const newDoc: Document = {
      id: Math.random().toString(36).slice(2, 10),
      lastModified: "Just now",
      ...doc,
    };
    this.documents.unshift(newDoc);
    return { data: newDoc, message: "created", success: true };
  }

  async updateDocument(
    id: string,
    updates: Partial<Document>
  ): Promise<ApiResponse<Document>> {
    await sleep(300);
    const idx = this.documents.findIndex(d => d.id === id);
    if (idx === -1) {
      return { data: null as any, message: "not found", success: false };
    }
    const updated: Document = {
      ...this.documents[idx],
      ...updates,
      lastModified: "Just now",
    };
    this.documents[idx] = updated;
    return { data: updated, message: "updated", success: true };
  }

  async getReviews(): Promise<ApiResponse<Review[]>> {
    await sleep(300);
    return { data: this.reviews, message: "ok", success: true };
  }
}

// Use mock API in development if no backend is configured
export const api =
  import.meta.env.VITE_USE_MOCK_API === "true" || !import.meta.env.VITE_API_BASE_URL
    ? new MockApiClient()
    : apiClient;
