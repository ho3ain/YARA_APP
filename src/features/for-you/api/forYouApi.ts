/**
 * For You Backend Synchronization Client
 */

export interface ForYouSyncPayload {
  favoriteSpecialties?: string[];
  preferredModality?: string;
  doctorGenderPreference?: string;
  healthGoals?: string[];
  personalizationLevel?: string;
}

export async function syncForYouPreferences(
  payload: ForYouSyncPayload,
  baseUrl = '',
): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${baseUrl}/api/v1/for-you/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return { success: res.ok };
  } catch {
    // Fail-soft: local store is source of truth during offline
    return { success: false };
  }
}

export async function sendRecommendationFeedback(
  recommendationId: string,
  action: 'dismissed' | 'completed' | 'helpful' | 'not_helpful',
  reasonText?: string,
  baseUrl = '',
): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${baseUrl}/api/v1/for-you/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recommendationId, action, reasonText }),
    });
    return { success: res.ok };
  } catch {
    return { success: false };
  }
}
