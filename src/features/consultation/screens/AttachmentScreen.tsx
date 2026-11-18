/**
 * Attachment Screen (Workstream 5: Medical Documents & Uploads).
 *
 * Secure medical file upload, scan status chips, and signed URL downloads.
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useRoute } from "@react-navigation/native";
import { useNetInfo } from "@react-native-community/netinfo";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { navigationRef } from "@/src/navigation/navigationRef";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import {
  consultationApi,
  type Attachment,
} from "@/src/lib/api/endpoints/consultation";

interface RouteParams {
  caseId: string;
}

export function AttachmentScreen() {
  const route = useRoute();
  const { caseId } = (route.params as RouteParams) || { caseId: "" };
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { isConnected } = useNetInfo();
  const isOnline = isConnected !== false;

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAttachments = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await consultationApi.listAttachments(caseId);
      setAttachments(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || "خطا در دریافت مدارک و پیوست‌ها");
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadAttachments();
  }, [loadAttachments]);

  const handleDownload = async (attachment: Attachment) => {
    try {
      const { url } = await consultationApi.getSignedUrl(attachment.attachment_id);
      if (url) {
        // Open in secure viewer
        navigationRef.navigate("Consultation.SecureViewer" as any, {
          caseId,
          attachmentId: attachment.attachment_id,
        });
      }
    } catch (err: any) {
      setError(err?.message || "خطا در دریافت لینک امن فایل");
    }
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return "0 KB";
    const kb = bytes / 1024;
    if (kb < 1024) return `${Math.round(kb)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  };

  const getScanStateChip = (state: string) => {
    switch (state) {
      case "CLEAN":
        return <Chip label="تایید امنیتی" variant="success" size="sm" />;
      case "QUARANTINED":
      case "INFECTED":
        return <Chip label="مسدود / آلوده" variant="error" size="sm" />;
      case "PENDING":
        return <Chip label="در حال اسکن" variant="neutral" size="sm" />;
      default:
        return <Chip label={state || "بررسی نشده"} variant="neutral" size="sm" />;
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom"]}>
      <Header
        title="مدارک و پیوست‌های پزشکی"
        subtitle="پیوست‌های ذخیره شده در محیط ایزوله و امن"
        showBack
        onBackPress={() => navigationRef.goBack()}
      />

      {loading ? (
        <LoadingState message="در حال بارگذاری مدارک..." />
      ) : error && attachments.length === 0 ? (
        <View style={styles.errorContainer}>
          <ErrorState
            message="خطا در دریافت مدارک"
            detail={error}
            onRetry={loadAttachments}
            retryLabel="تلاش مجدد"
          />
        </View>
      ) : attachments.length === 0 ? (
        <EmptyState
          icon="FilePlus"
          title="مدرکی ضمیمه نشده است"
          message="تاکنون مدرک یا آزمایشی برای این پرونده بارگذاری نشده است."
        />
      ) : (
        <FlatList
          data={attachments}
          keyExtractor={(item) => item.attachment_id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isClean = item.scan_state === "CLEAN";
            return (
              <Card
                variant="default"
                padding="md"
                interactive={isClean}
                onPress={() => isClean && handleDownload(item)}
                style={styles.attachmentCard}
              >
                <View style={styles.topRow}>
                  <View style={styles.iconCircle}>
                    <AppIcon name="FileText" size={20} color={theme.colors.action.primary} />
                  </View>
                  <View style={styles.infoCol}>
                    <AppText variant="bodyMd" weight="bold" numberOfLines={1} style={styles.fileName}>
                      {item.storage_key ? item.storage_key.split("/").pop() : "مدرک پزشکی"}
                    </AppText>
                    <AppText variant="captionSm" color="tertiary">
                      {`${formatFileSize(item.size_bytes)} • ${item.detected_mime_type || "فایل"}`}
                    </AppText>
                  </View>
                  {getScanStateChip(item.scan_state)}
                </View>

                {isClean && (
                  <View style={styles.actionRow}>
                    <Button
                      title="مشاهده امن"
                      variant="ghost"
                      size="sm"
                      rightIcon="Eye"
                      onPress={() => handleDownload(item)}
                    />
                  </View>
                )}
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    errorContainer: {
      flex: 1,
      padding: theme.spacing.lg,
      justifyContent: "center",
    },
    listContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
      gap: theme.spacing.sm,
    },
    attachmentCard: {
      gap: theme.spacing.sm,
    },
    topRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.colors.background.tinted,
      alignItems: "center",
      justifyContent: "center",
    },
    infoCol: {
      flex: 1,
      alignItems: "flex-end",
    },
    fileName: {
      textAlign: "right",
    },
    actionRow: {
      flexDirection: "row-reverse",
      justifyContent: "flex-end",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      paddingTop: theme.spacing.xs,
    },
  });
