import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { notificationApi, NotificationEntity } from "@/src/lib/api/endpoints/notification";
import { useNetInfo } from "@react-native-community/netinfo";

export const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: () => [...notificationKeys.lists()] as const,
  unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
};

export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => notificationApi.getUnreadCount(),
    staleTime: 60 * 1000,
  });
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(),
    queryFn: async ({ pageParam = 1 }) => {
      // Endpoint responds with [data, total] natively from backend QBs
      const response = await notificationApi.listNotifications(pageParam as number, 20);
      // Determine if there is a next page natively
      // response could be array depending on exact backend DTO. Let's assume standard format for now.
      const isArray = Array.isArray(response);
      const data = isArray ? response : (response as any).data || response;
      return { data, pageParam: pageParam as number };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.data.length < 20) return undefined;
      return lastPage.pageParam + 1;
    },
    staleTime: 60 * 1000,
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();
  const netInfo = useNetInfo();

  return useMutation({
    mutationFn: async (id: string) => {
      // We block marking as read offline to prevent split-brain cache issues per contract
      const isConnected = !!netInfo.isConnected && !!netInfo.isInternetReachable;
      if (!isConnected) {
         return Promise.reject(new Error("OFFLINE"));
      }
      return notificationApi.markAsRead(id);
    },
    onMutate: async (id) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: notificationKeys.list() });
      await queryClient.cancelQueries({ queryKey: notificationKeys.unreadCount() });

      const prevList = queryClient.getQueryData(notificationKeys.list());
      const prevCount = queryClient.getQueryData(notificationKeys.unreadCount());

      // Decrement counter
      if (typeof prevCount === 'number' && prevCount > 0) {
        queryClient.setQueryData(notificationKeys.unreadCount(), prevCount - 1);
      }

      // Mark dot as read in UI
      queryClient.setQueryData(notificationKeys.list(), (oldData: any) => {
        if (!oldData) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page: any) => ({
            ...page,
            data: page.data.map((item: NotificationEntity) =>
              item.notification_id === id ? { ...item, read_at: new Date().toISOString(), status: 'READ' } : item
            ),
          })),
        };
      });

      return { prevList, prevCount };
    },
    onError: (err, id, context) => {
      if (err.message !== "OFFLINE" && context) {
         // Rollback UI
         queryClient.setQueryData(notificationKeys.list(), context.prevList);
         queryClient.setQueryData(notificationKeys.unreadCount(), context.prevCount);
      }
    },
    onSettled: (data, err) => {
      if (err?.message !== "OFFLINE") {
         queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
      }
    }
  });
}
