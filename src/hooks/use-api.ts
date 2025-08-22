import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type Document, type Review, type Comment, type ApiResponse } from '@/services/api';
import { useState } from "react";

interface CreateDocumentInput {
  title: string;
  content: string;
  author: string;
  branch?: string;
  status?: string;
  collaborators?: number;
}

interface CreateDocumentHook {
  isPending: boolean;
  mutateAsync: (input: CreateDocumentInput) => Promise<void>;
}

export function useCreateDocument(): CreateDocumentHook {
  const [isPending, setIsPending] = useState(false);

  const mutateAsync = async (_input: CreateDocumentInput) => {
    setIsPending(true);
    try {
      // Placeholder: integrate real API later
      await new Promise((r) => setTimeout(r, 300));
    } finally {
      setIsPending(false);
    }
  };

  return { isPending, mutateAsync };
}

// List of documents
export function useDocuments() {
  return useQuery({
    queryKey: ['documents'],
    queryFn: () => api.getDocuments(),
    staleTime: 60 * 1000,
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: ['documents', id],
    queryFn: () => api.getDocument(id),
    enabled: !!id,
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Document> }) =>
      api.updateDocument(id, updates),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents', id] });
    },
  });
}

// Custom hook for reviews
export function useReviews() {
  return useQuery({
    queryKey: ['reviews'],
    queryFn: () => api.getReviews(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (review: Omit<Review, 'id' | 'createdAt'>) =>
      api.createReview(review),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
    },
  });
}

// Custom hook for comments
export function useComments(documentId: string) {
  return useQuery({
    queryKey: ['comments', documentId],
    queryFn: () => api.getComments(documentId),
    enabled: !!documentId,
  });
}

export function useAddComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ documentId, comment }: {
      documentId: string;
      comment: Omit<Comment, 'id' | 'timestamp'>
    }) => api.addComment(documentId, comment),
    onSuccess: (_, { documentId }) => {
      queryClient.invalidateQueries({ queryKey: ['comments', documentId] });
    },
  });
}

// Utility hook for API status
export function useApiStatus() {
  const documentsQuery = useDocuments();
  const reviewsQuery = useReviews();

  const isLoading = documentsQuery.isLoading || reviewsQuery.isLoading;
  const isError = documentsQuery.isError || reviewsQuery.isError;
  const error = documentsQuery.error || reviewsQuery.error;

  return { isLoading, isError, error };
}
