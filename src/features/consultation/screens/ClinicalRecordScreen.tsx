import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';

import {
  consultationApi,
  type ClinicalRecord,
} from '@/src/lib/api/endpoints/consultation';

interface RouteParams {
  recordId: string;
  isProvider?: boolean;
}

export function ClinicalRecordScreen() {
  const route = useRoute();
  const { recordId, isProvider } = route.params as RouteParams;

  const [record, setRecord] = useState<ClinicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  // Editable fields
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [providerAssessment, setProviderAssessment] = useState('');
  const [recommendations, setRecommendations] = useState('');

  const loadRecord = useCallback(async () => {
    try {
      const data = await consultationApi.getClinicalRecord(recordId);
      setRecord(data);
      setReasonForVisit(data.reason_for_visit || '');
      setProviderAssessment(data.provider_assessment || '');
      setRecommendations(data.recommendations || '');
      setError(null);
    } catch (err) {
      setError('Failed to load clinical record');
    } finally {
      setLoading(false);
    }
  }, [recordId]);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  const handleSave = async () => {
    if (!record) return;
    setSaving(true);
    try {
      const updated = await consultationApi.updateClinicalRecord(recordId, {
        reason_for_visit: reasonForVisit,
        provider_assessment: providerAssessment,
        recommendations,
      });
      setRecord(updated);
      setEditMode(false);
    } catch (err) {
      setError('Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleFinalize = async () => {
    setSaving(true);
    try {
      const updated = await consultationApi.finalizeClinicalRecord(recordId);
      setRecord(updated);
    } catch (err) {
      setError('Failed to finalize record');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!record) {
    return (
      <View style={styles.centerContainer}>
        <Text>Record not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Clinical Record</Text>
        <View style={styles.statusBadge}>
          <Text style={styles.statusText}>{record.status}</Text>
        </View>
        <Text style={styles.meta}>
          Version {record.version} • {record.author_role}
        </Text>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reason for Visit</Text>
        {editMode && isProvider ? (
          <TextInput
            style={styles.input}
            value={reasonForVisit}
            onChangeText={setReasonForVisit}
            multiline
          />
        ) : (
          <Text style={styles.text}>{record.reason_for_visit || 'Not specified'}</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Provider Assessment</Text>
        {editMode && isProvider ? (
          <TextInput
            style={styles.input}
            value={providerAssessment}
            onChangeText={setProviderAssessment}
            multiline
          />
        ) : (
          <Text style={styles.text}>{record.provider_assessment || 'Not specified'}</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recommendations</Text>
        {editMode && isProvider ? (
          <TextInput
            style={styles.input}
            value={recommendations}
            onChangeText={setRecommendations}
            multiline
          />
        ) : (
          <Text style={styles.text}>{record.recommendations || 'Not specified'}</Text>
        )}
      </View>

      {isProvider && record.status === 'DRAFT' && (
        <View style={styles.actions}>
          {editMode ? (
            <>
              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.buttonText}>
                  {saving ? 'Saving...' : 'Save'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={() => setEditMode(false)}
              >
                <Text style={styles.buttonText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={[styles.button, styles.primaryButton]}
                onPress={() => setEditMode(true)}
              >
                <Text style={styles.buttonText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={handleFinalize}
                disabled={saving}
              >
                <Text style={styles.buttonText}>
                  {saving ? 'Finalizing...' : 'Finalize'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  statusText: {
    color: '#1e40af',
    fontWeight: 'bold',
    fontSize: 12,
  },
  meta: {
    color: '#6b7280',
    fontSize: 14,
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
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  text: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 80,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
  },
  secondaryButton: {
    backgroundColor: '#6b7280',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
