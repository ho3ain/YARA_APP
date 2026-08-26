import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { reminderApi } from "@/src/lib/api/endpoints/reminder";

export const reminderKeys = {
  all: ["reminders"] as const,
  todays: () => [...reminderKeys.all, "today"] as const,
  today: (patientId?: string, date?: string) => [...reminderKeys.todays(), patientId, date] as const,
  performances: () => [...reminderKeys.all, "performance"] as const,
  performance: (patientId?: string, from?: string, to?: string) => [...reminderKeys.performances(), patientId, from, to] as const,
  streaks: () => [...reminderKeys.all, "streak"] as const,
  streak: (patientId?: string) => [...reminderKeys.streaks(), patientId] as const,
};

export function useTodayReminders(patientId?: string, date?: string) {
  return useQuery({
    queryKey: reminderKeys.today(patientId, date),
    queryFn: () => reminderApi.getToday(patientId, date),
  });
}

export function useReminderPerformance(patientId?: string, from?: string, to?: string) {
  return useQuery({
    queryKey: reminderKeys.performance(patientId, from, to),
    queryFn: () => reminderApi.getPerformance(patientId, from, to),
  });
}

export function useReminderStreak(patientId?: string) {
  return useQuery({
    queryKey: reminderKeys.streak(patientId),
    queryFn: () => reminderApi.getStreak(patientId),
  });
}

export function useCompleteOccurrence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      reminderApi.completeOccurrence(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
      queryClient.invalidateQueries({ queryKey: reminderKeys.streaks() });
    },
  });
}

export function useSkipOccurrence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      reminderApi.skipOccurrence(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
      queryClient.invalidateQueries({ queryKey: reminderKeys.streaks() });
    },
  });
}

export function useUpdateOccurrence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { override_time?: string; override_dose?: string; note?: string };
    }) => reminderApi.updateOccurrence(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderKeys.todays() });
    },
  });
}

export function useCreateReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: any; idempotencyKey?: string }) =>
      reminderApi.createReminder(payload, idempotencyKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reminderKeys.all });
    },
  });
}
