import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';

import { consultationApi } from '@/src/lib/api/endpoints/consultation';

interface RouteParams {
  patientUserId: string;
}

interface JourneyEntry {
  journey_id: string;
  care_request_id?: string;
  service_case_id?: string;
  journey_type: string;
  summary: Record<string, unknown>;
  created_at: string;
}

export function ConsultationHistoryScreen() {
  const route = useRoute();
  const { patientUserId } = route.params as RouteParams;

  const [journey, setJourney] = useState<JourneyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJourney = useCallback(async () => {
    try {
      const data = await consultationApi.getJourney(patientUserId);
      setJourney(data as unknown as JourneyEntry[]);
      setError(null);
    } catch (err) {
      setError('Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [patientUserId]);

  useEffect(() => {
    loadJourney();
  }, [loadJourney]);

  const renderEntry = ({ item }: { item: JourneyEntry }) => (
    <View style={styles.entry}>
      <Text style={styles.entryType}>{item.journey_type}</Text>
      <Text style={styles.entryDate}>
        {new Date(item.created_at).toLocaleDateString()}
      </Text>
      {item.service_case_id && (
        <Text style={styles.entryDetail}>Case: {item.service_case_id.slice(0, 8)}...</Text>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Consultation History</Text>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <FlatList
        data={journey}
        renderItem={renderEntry}
        keyExtractor={(item) => item.journey_id}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No history entries yet</Text>
            <Text style={styles.emptySubtext}>
              Your consultation history will appear here.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
    color: '#991b1b',
  },
  entry: {
    backgroundColor: '#f9fafb',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  entryType: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  entryDate: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  entryDetail: {
    fontSize: 12,
    color: '#9ca3af',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
  },
});
