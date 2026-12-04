"use client";

import { create } from "zustand";

type AdminUiState = {
  ticketStatusFilter: string;
  ticketSearchQuery: string;
  selectedTicketId: string | null;
  setTicketStatusFilter: (status: string) => void;
  setTicketSearchQuery: (query: string) => void;
  setSelectedTicketId: (id: string | null) => void;
  resetUiState: () => void;
};

export const useAdminUiStore = create<AdminUiState>((set) => ({
  ticketStatusFilter: "all",
  ticketSearchQuery: "",
  selectedTicketId: null,
  setTicketStatusFilter: (ticketStatusFilter) => set({ ticketStatusFilter }),
  setTicketSearchQuery: (ticketSearchQuery) => set({ ticketSearchQuery }),
  setSelectedTicketId: (selectedTicketId) => set({ selectedTicketId }),
  resetUiState: () =>
    set({
      ticketStatusFilter: "all",
      ticketSearchQuery: "",
      selectedTicketId: null,
    }),
}));
