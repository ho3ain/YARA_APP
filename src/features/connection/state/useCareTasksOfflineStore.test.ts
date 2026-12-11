import { useCareTasksOfflineStore } from "./useCareTasksOfflineStore";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";

const mockTask: CareTask = {
  id: "task-offline-1",
  patient_id: "patient-1",
  created_by_user_id: "user-1",
  assigned_to_user_id: "user-2",
  task_type: "medication",
  status: "pending",
  priority: "normal",
  title: "مصرف قرص متفورمین ۵۰۰",
  description: "بعد از ناهار",
  due_at: "2026-11-10T12:00:00Z",
  completed_at: null,
  completed_by_user_id: null,
  related_treatment_id: null,
  related_occurrence_id: null,
  patient_confirmation_required: false,
  patient_confirmation_status: "none",
  created_at: "2026-11-09T08:00:00Z",
  updated_at: "2026-11-09T08:00:00Z",
};

describe("useCareTasksOfflineStore", () => {
  beforeEach(() => {
    useCareTasksOfflineStore.getState().clearCache();
  });

  it("stores and retrieves cached tasks for a patient", () => {
    expect(useCareTasksOfflineStore.getState().getCachedTasks("patient-1")).toEqual([]);

    useCareTasksOfflineStore.getState().setCachedTasks("patient-1", [mockTask]);
    expect(useCareTasksOfflineStore.getState().getCachedTasks("patient-1")).toHaveLength(1);
    expect(useCareTasksOfflineStore.getState().getCachedTasks("patient-1")[0].title).toBe("مصرف قرص متفورمین ۵۰۰");
  });

  it("adds and updates cached tasks optimistically", () => {
    useCareTasksOfflineStore.getState().setCachedTasks("patient-1", [mockTask]);

    const newTask: CareTask = {
      ...mockTask,
      id: "task-offline-2",
      title: "ثبت قند خون ناشتا",
      task_type: "measurement",
    };

    useCareTasksOfflineStore.getState().addCachedTask("patient-1", newTask);
    expect(useCareTasksOfflineStore.getState().getCachedTasks("patient-1")).toHaveLength(2);

    useCareTasksOfflineStore.getState().updateCachedTask("task-offline-1", { status: "completed" });
    const updated = useCareTasksOfflineStore.getState().getCachedTasks("patient-1").find((t) => t.id === "task-offline-1");
    expect(updated?.status).toBe("completed");

    useCareTasksOfflineStore.getState().removeCachedTask("task-offline-2");
    expect(useCareTasksOfflineStore.getState().getCachedTasks("patient-1")).toHaveLength(1);
  });
});
