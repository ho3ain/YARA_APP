import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';

import {
  consultationApi,
  type CallSession,
} from '@/src/lib/api/endpoints/consultation';

interface RouteParams {
  serviceCaseId: string;
  callType: 'AUDIO' | 'VIDEO';
}

export function CallScreen() {
  const route = useRoute();
  const { serviceCaseId, callType } = route.params as RouteParams;

  const [call, setCall] = useState<CallSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const createCall = useCallback(async () => {
    try {
      const data = await consultationApi.createCall({
        service_case_id: serviceCaseId,
        call_type: callType,
      });
      setCall(data);
      setError(null);
    } catch (err) {
      setError('Failed to create call. RTC not configured.');
    } finally {
      setLoading(false);
    }
  }, [serviceCaseId, callType]);

  useEffect(() => {
    createCall();
  }, [createCall]);

  const handleTransition = async (to: string) => {
    if (!call) return;
    setActionLoading(true);
    try {
      const updated = await consultationApi.transitionCall(call.call_id, { to });
      setCall(updated);
    } catch (err) {
      setError(`Failed to ${to.toLowerCase()} call`);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Preparing call...</Text>
      </View>
    );
  }

  if (error && !call) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.infoText}>
          Call infrastructure is not configured yet. This is a foundation-only feature.
        </Text>
        <TouchableOpacity style={styles.button} onPress={createCall}>
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!call) {
    return (
      <View style={styles.centerContainer}>
        <Text>Call not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.callInfo}>
        <Text style={styles.callType}>
          {call.call_type === 'AUDIO' ? 'Audio' : 'Video'} Call
        </Text>
        <Text style={styles.callStatus}>Status: {call.status}</Text>
        <Text style={styles.recordingStatus}>
          Recording: {call.recording_enabled ? 'Enabled' : 'Disabled'}
        </Text>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={styles.actions}>
        {call.status === 'CREATED' && (
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => handleTransition('PREPARING')}
            disabled={actionLoading}
          >
            <Text style={styles.buttonText}>
              {actionLoading ? 'Preparing...' : 'Prepare'}
            </Text>
          </TouchableOpacity>
        )}

        {call.status === 'READY' && (
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => handleTransition('ACTIVE')}
            disabled={actionLoading}
          >
            <Text style={styles.buttonText}>
              {actionLoading ? 'Starting...' : 'Start Call'}
            </Text>
          </TouchableOpacity>
        )}

        {call.status === 'ACTIVE' && (
          <TouchableOpacity
            style={[styles.button, styles.dangerButton]}
            onPress={() => handleTransition('ENDED')}
            disabled={actionLoading}
          >
            <Text style={styles.buttonText}>
              {actionLoading ? 'Ending...' : 'End Call'}
            </Text>
          </TouchableOpacity>
        )}

        {(call.status === 'ENDED' || call.status === 'CANCELLED' || call.status === 'FAILED') && (
          <Text style={styles.endedText}>Call ended</Text>
        )}
      </View>

      <View style={styles.info}>
        <Text style={styles.infoText}>
          Note: This is a foundation-only implementation. Real RTC is not configured.
          Recording is permanently disabled.
        </Text>
      </View>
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
    padding: 16,
  },
  loadingText: {
    marginTop: 16,
    color: '#6b7280',
  },
  errorText: {
    color: '#991b1b',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
  },
  infoText: {
    color: '#6b7280',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  callInfo: {
    alignItems: 'center',
    marginBottom: 32,
  },
  callType: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  callStatus: {
    fontSize: 16,
    color: '#374151',
    marginBottom: 4,
  },
  recordingStatus: {
    fontSize: 14,
    color: '#6b7280',
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  actions: {
    alignItems: 'center',
    marginBottom: 32,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    minWidth: 200,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
  },
  dangerButton: {
    backgroundColor: '#ef4444',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  endedText: {
    fontSize: 18,
    color: '#6b7280',
  },
  info: {
    marginTop: 'auto',
    padding: 16,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
  },
});
