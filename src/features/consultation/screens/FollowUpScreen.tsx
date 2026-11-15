import React, { useState } from 'react';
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

import { consultationApi } from '@/src/lib/api/endpoints/consultation';

interface RouteParams {
  serviceCaseId: string;
}

const FOLLOW_UP_TYPES = [
  { value: 'RECOMMENDATION', label: 'Recommendation' },
  { value: 'REMINDER', label: 'Reminder' },
  { value: 'STATUS_CHECK', label: 'Status Check' },
  { value: 'NEW_CONSULTATION_REQUEST', label: 'New Consultation Request' },
  { value: 'NEW_BOOKING', label: 'New Booking' },
];

export function FollowUpScreen() {
  const route = useRoute();
  const { serviceCaseId } = route.params as RouteParams;

  const [followUpType, setFollowUpType] = useState('RECOMMENDATION');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      await consultationApi.createFollowUp({
        service_case_id: serviceCaseId,
        follow_up_type: followUpType,
        notes: notes.trim() || undefined,
      });
      setSuccess(true);
    } catch (err) {
      setError('Failed to create follow-up');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.successText}>Follow-up created successfully</Text>
        <Text style={styles.infoText}>
          The follow-up is now scheduled. It will not automatically create a new consultation or booking.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Create Follow-up</Text>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.label}>Follow-up Type</Text>
        {FOLLOW_UP_TYPES.map((type) => (
          <TouchableOpacity
            key={type.value}
            style={[
              styles.typeButton,
              followUpType === type.value && styles.typeButtonActive,
            ]}
            onPress={() => setFollowUpType(type.value)}
          >
            <Text
              style={[
                styles.typeText,
                followUpType === type.value && styles.typeTextActive,
              ]}
            >
              {type.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Follow-up notes..."
          multiline
        />
      </View>

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleCreate}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Create Follow-up</Text>
        )}
      </TouchableOpacity>

      <View style={styles.info}>
        <Text style={styles.infoText}>
          Note: Follow-up does not automatically create a new consultation or booking.
          If a new clinical interaction is needed, use the standard request/booking flow.
        </Text>
      </View>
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
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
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
  successText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#065f46',
    marginBottom: 8,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    minHeight: 100,
  },
  typeButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    marginBottom: 8,
  },
  typeButtonActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  typeText: {
    color: '#374151',
    fontSize: 16,
  },
  typeTextActive: {
    color: '#fff',
    fontWeight: 'bold',
  },
  button: {
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    backgroundColor: '#9ca3af',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  info: {
    marginTop: 24,
    padding: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
  },
  infoText: {
    color: '#6b7280',
    fontSize: 14,
    lineHeight: 20,
  },
});
