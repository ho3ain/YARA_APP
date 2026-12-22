import { create } from "zustand";
import { communityApi } from "@/src/lib/api/endpoints/community";
import { haptics } from "@/src/lib/haptics";
import Toast from "react-native-toast-message";

interface DoctorFollowState {
  followedDoctorIds: Record<string, boolean>;
  isInitialized: boolean;

  isFollowing: (doctorId?: string | null) => boolean;
  setFollowing: (doctorId: string, isFollowing: boolean) => void;
  initializeFollows: (followedIds: string[]) => void;
  syncFromBackend: () => Promise<void>;
  toggleFollow: (doctor: { id: string; name: string }) => Promise<boolean>;
}

export const useDoctorFollowStore = create<DoctorFollowState>((set, get) => ({
  followedDoctorIds: {},
  isInitialized: false,

  isFollowing: (doctorId) => {
    if (!doctorId) return false;
    return Boolean(get().followedDoctorIds[doctorId]);
  },

  setFollowing: (doctorId, isFollowing) => {
    set((state) => ({
      followedDoctorIds: {
        ...state.followedDoctorIds,
        [doctorId]: isFollowing,
      },
    }));
  },

  initializeFollows: (followedIds) => {
    const map: Record<string, boolean> = {};
    for (const id of followedIds) {
      if (id) {
        map[id] = true;
      }
    }
    set({ followedDoctorIds: map, isInitialized: true });
  },

  syncFromBackend: async () => {
    try {
      const res = await communityApi.getFollowedPublishers().catch(() => null);
      if (res?.data?.followed_publisher_ids) {
        get().initializeFollows(res.data.followed_publisher_ids);
        return;
      }
      const myFollows = await communityApi.getMyFollows().catch(() => null);
      if (myFollows?.data?.items) {
        const ids = myFollows.data.items.map((f: any) => f.provider_user_id || f.id);
        get().initializeFollows(ids);
      }
    } catch {
      //
    }
  },

  toggleFollow: async (doctor) => {
    const current = get().isFollowing(doctor.id);
    const willFollow = !current;

    // 1. Optimistic Global State Update
    get().setFollowing(doctor.id, willFollow);

    // 2. Haptics & Feedback
    if (willFollow) {
      haptics.success();
      Toast.show({
        type: "success",
        text1: "عضویت در جامعه سلامت انجام شد",
        text2: `به جامعه سلامت ${doctor.name} پیوستید 🎉`,
      });
    } else {
      haptics.toggle();
      Toast.show({
        type: "info",
        text1: "لغو عضویت انجام شد",
        text2: `شما از جامعه سلامت ${doctor.name} خارج شدید.`,
      });
    }

    // 3. Backend Persistence
    try {
      if (willFollow) {
        await Promise.all([
          communityApi.followPublisher(doctor.id).catch(() => null),
          communityApi.followProvider(doctor.id).catch(() => null),
        ]);
      } else {
        await Promise.all([
          communityApi.unfollowPublisher(doctor.id).catch(() => null),
          communityApi.unfollowProvider(doctor.id).catch(() => null),
        ]);
      }
      return willFollow;
    } catch {
      // Rollback on true network failure
      get().setFollowing(doctor.id, current);
      return current;
    }
  },
}));
