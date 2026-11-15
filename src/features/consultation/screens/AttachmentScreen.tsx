import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute } from '@react-navigation/native';

import {
  consultationApi,
  type Attachment,
} from '@/src/lib/api/endpoints/consultation';

interface RouteParams {
  caseId: string;
}

export function AttachmentScreen() {
  const route = useRoute();
  const { caseId } = route.params as RouteParams;

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const loadAttachments = useCallback(async () => {
    try {
      const data = await consultationApi.listAttachments(caseId);
      setAttachments(data);
      setError(null);
    } catch (err) {
      setError('Failed to load attachments');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

  const handleDownload = async (attachmentId: string) => {
    setDownloading(attachmentId);
    try {
      const { url } = await consultationApi.getSignedUrl(attachmentId);
      // In production, this would open the URL or download the file
      setError(null);
    } catch (err) {
      setError('Failed to download attachment');
    } finally {
      setDownloading(null);
    }
  };

  const getScanStatusColor = (state: string) => {
    switch (state) {
      case 'clean':
        return '#065f46';
      case 'quarantined':
        return '#92400e';
      case 'rejected':
        return '#991b1b';
      case 'scanning':
        return '#1e40af';
      default:
        return '#6b7280';
    }
  };

  const renderAttachment = ({ item }: { item: Attachment }) => (
    <View style={styles.attachment}>
      <View style={styles.attachmentInfo}>
        <Text style={styles.attachmentName}>
          {item.storage_key.split('/').pop() || 'Attachment'}
        </Text>
        <Text style={styles.attachmentMeta}>
          {item.detected_mime_type} • {(item.size_bytes / 1024).toFixed(1)} KB
        </Text>
        <Text
          style={[
            styles.scanStatus,
            { color: getScanStatusColor(item.scan_state) },
          ]}
        >
          Status: {item.scan_state}
        </Text>
      </View>
      {item.scan_state === 'clean' && (
        <TouchableOpacity
          style={styles.downloadButton}
          onPress={() => handleDownload(item.attachment_id)}
          disabled={downloading === item.attachment_id}
        >
          {downloading === item.attachment_id ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.downloadText}>Download</Text>
          )}
        </TouchableOpacity>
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
      <Text style={styles.title}>Attachments</Text>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <FlatList
        data={attachments}
        renderItem={renderAttachment}
        keyExtractor={(item) => item.attachment_id}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No attachments yet</Text>
          </View>
        }
      />

      <View style={styles.info}>
        <Text style={styles.infoText}>
          Only files that have passed security scanning are available for download.
          Files pending scan or quarantined cannot be accessed.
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
  attachment: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  attachmentInfo: {
    flex: 1,
  },
  attachmentName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  attachmentMeta: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  scanStatus: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  downloadButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  downloadText: {
    color: '#fff',
    fontWeight: 'bold',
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
  },
  info: {
    marginTop: 16,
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
