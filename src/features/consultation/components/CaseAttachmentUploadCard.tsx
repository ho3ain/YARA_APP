/**
 * Canonical Case & Intake-Session File Management Card (Phase 2.1).
 *
 * Uses existing File Management (`ServiceCase.CaseAttachment` via
 * `/intake/sessions/:id/attachments` or `/service-cases/:id/attachments`) —
 * zero parallel storage/upload system. Supports guided document requirements
 * linked directly to `questionId`, `sessionId`, and `caseId`.
 */

import React, { useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Chip } from "@/src/components/ui/Chip";
import { Input } from "@/src/components/ui/Input";
import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import {
  consultationCasesApi,
  intakeApi,
  type IntakeAttachmentRecord,
} from "@/src/lib/api/endpoints";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { consultationKeys } from "../hooks/queryKeys";
import { describeConsultationError } from "../utils/consultationErrors";
import { asString } from "../utils/records";
import { SectionHeader } from "./primitives";

export interface DocumentRequirementPrompt {
  document_type: string;
  required?: boolean;
  question_id?: string;
  question_label?: string;
}

type Props = {
  sessionId?: string;
  caseId?: string | null;
  isOnline: boolean;
  documentRequirements?: DocumentRequirementPrompt[];
  allowedDocumentTypes?: string[];
  focusedDocType?: string | null;
  focusedQuestionId?: string | null;
  focusSeq?: number;
  onUploadedAttachment?: (attachment: {
    attachment_id: string;
    file_name: string;
    question_id?: string;
    document_type?: string;
  }) => void;
};

const DOC_TYPE_LABELS: Record<string, string> = {
  lab_report: "نتیجه آزمایش",
  prescription_image: "تصویر نسخه",
  discharge_summary: "خلاصه ترخیص",
  medication_photo: "تصویر بسته‌بندی دارو",
  imaging_report: "گزارش تصویربرداری",
  clinical_document: "مدرک بالینی",
};

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

function bytesToBase64(bytes: Uint8Array): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += alphabet[(triplet >> 18) & 0x3f];
    out += alphabet[(triplet >> 12) & 0x3f];
    out += has1 ? alphabet[(triplet >> 6) & 0x3f] : "=";
    out += has2 ? alphabet[triplet & 0x3f] : "=";
  }
  return out;
}

function stripDataUrlPrefix(raw: string): string {
  const idx = raw.indexOf(",");
  return idx >= 0 && raw.slice(0, idx).includes("base64")
    ? raw.slice(idx + 1)
    : raw;
}

function inferMimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export function CaseAttachmentUploadCard({
  sessionId,
  caseId,
  isOnline,
  documentRequirements = [],
  allowedDocumentTypes = [],
  focusedDocType,
  focusedQuestionId,
  focusSeq = 0,
  onUploadedAttachment,
}: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const qc = useQueryClient();

  const [manualSelection, setManualSelection] = useState<{
    docType: string;
    questionId?: string;
    atSeq: number;
  } | null>(null);
  const usingManual = manualSelection && manualSelection.atSeq === focusSeq;
  const selectedDocType = usingManual
    ? manualSelection.docType
    : (focusedDocType ??
      documentRequirements[0]?.document_type ??
      allowedDocumentTypes[0] ??
      "clinical_document");
  const selectedQuestionId = usingManual
    ? manualSelection.questionId
    : (focusedQuestionId ?? documentRequirements[0]?.question_id);
  const [manualFileName, setManualFileName] = useState("");
  const [manualMimeType, setManualMimeType] = useState("image/jpeg");
  const [manualBase64, setManualBase64] = useState("");
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pickingNative, setPickingNative] = useState(false);
  const webFileInputRef = useRef<HTMLInputElement | null>(null);

  const sessionAttachments = useQuery({
    queryKey: consultationKeys.intakeSessionAttachments(sessionId ?? ""),
    queryFn: () => intakeApi.listSessionAttachments(sessionId ?? ""),
    enabled: Boolean(sessionId) && isOnline,
    retry: false,
  });

  const caseAttachments = useQuery({
    queryKey: consultationKeys.caseAttachments(caseId ?? ""),
    queryFn: () => consultationCasesApi.listAttachments(caseId ?? ""),
    enabled: Boolean(!sessionId && caseId) && isOnline,
    retry: false,
  });

  const upload = useMutation({
    mutationFn: async (vars: {
      fileName: string;
      declaredMimeType: string;
      contentBase64: string;
      questionId?: string;
      documentType?: string;
    }) => {
      const key = newIdempotencyKey();
      if (sessionId) {
        return intakeApi.uploadSessionAttachment(sessionId, vars, key);
      }
      if (caseId) {
        return consultationCasesApi.uploadAttachment(
          caseId,
          { ...vars, intakeSessionId: sessionId },
          key,
        );
      }
      throw new Error("NO_SESSION_OR_CASE_FOR_UPLOAD");
    },
    onSuccess: (res, vars) => {
      setUploadError(null);
      setUploadNotice("مدرک با موفقیت در سامانه مدیریت فایل امن بارگذاری و به پرونده متصل شد.");
      setManualFileName("");
      setManualBase64("");
      const createdId = asString((res as Record<string, unknown>)?.attachment_id);
      if (createdId && onUploadedAttachment) {
        onUploadedAttachment({
          attachment_id: createdId,
          file_name: vars.fileName,
          question_id: vars.questionId,
          document_type: vars.documentType,
        });
      }
      if (sessionId) {
        void qc.invalidateQueries({
          queryKey: consultationKeys.intakeSessionAttachments(sessionId),
        });
        void qc.invalidateQueries({
          queryKey: consultationKeys.intakeSession(sessionId),
        });
      }
      if (caseId) {
        void qc.invalidateQueries({
          queryKey: consultationKeys.caseAttachments(caseId),
        });
      }
    },
    onError: (err) => setUploadError(describeConsultationError(err)),
  });

  const items: IntakeAttachmentRecord[] = sessionId
    ? Array.isArray(sessionAttachments.data)
      ? sessionAttachments.data
      : []
    : Array.isArray(caseAttachments.data)
      ? (caseAttachments.data as unknown as IntakeAttachmentRecord[])
      : [];

  const docChoices = Array.from(
    new Set([
      ...documentRequirements.map((r) => r.document_type),
      ...allowedDocumentTypes,
      "clinical_document",
    ]),
  );

  const readFileBlobAsBase64 = (file: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        resolve(stripDataUrlPrefix(result));
      };
      reader.onerror = () => reject(new Error("FILE_READ_FAILED"));
      reader.readAsDataURL(file);
    });

  const handleNativeDocumentPick = async () => {
    setUploadError(null);
    setPickingNative(true);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ALLOWED_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
        base64: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) {
        return;
      }
      const asset = res.assets[0];
      const fileName = asset.name || "clinical_document";
      const mime = asset.mimeType || inferMimeFromName(fileName);
      if (!ALLOWED_MIME_TYPES.includes(mime)) {
        setUploadError("فرمت فایل باید یکی از PDF، JPEG، PNG یا WEBP باشد.");
        return;
      }

      let base64Payload = asset.base64 ? stripDataUrlPrefix(asset.base64) : "";
      if (!base64Payload && asset.file) {
        base64Payload = await readFileBlobAsBase64(asset.file);
      }
      if (!base64Payload && asset.uri) {
        const resp = await fetch(asset.uri);
        const buf = await resp.arrayBuffer();
        base64Payload = bytesToBase64(new Uint8Array(buf));
      }
      if (!base64Payload) {
        setUploadError("امکان خواندن محتوای فایل انتخابی از دستگاه وجود نداشت.");
        return;
      }

      upload.mutate({
        fileName,
        declaredMimeType: mime,
        contentBase64: base64Payload,
        questionId: selectedQuestionId,
        documentType: selectedDocType,
      });
    } catch (err) {
      setUploadError(describeConsultationError(err));
    } finally {
      setPickingNative(false);
    }
  };

  const handleWebFileSelected = async (file: File | null) => {
    if (!file) return;
    const mime = file.type || inferMimeFromName(file.name);
    if (!ALLOWED_MIME_TYPES.includes(mime)) {
      setUploadError("فرمت فایل باید یکی از PDF، JPEG، PNG یا WEBP باشد.");
      return;
    }
    try {
      const b64 = await readFileBlobAsBase64(file);
      upload.mutate({
        fileName: file.name,
        declaredMimeType: mime,
        contentBase64: b64,
        questionId: selectedQuestionId,
        documentType: selectedDocType,
      });
    } catch (err) {
      setUploadError(describeConsultationError(err));
    }
  };

  return (
    <Card
      variant="default"
      padding="md"
      style={styles.card}
      testID="case-attachment-upload-card"
    >
      <SectionHeader
        title="مدارک و فایل‌های بالینی مرتبط"
        caption="بارگذاری امن مستقیم به سرویس مدیریت فایل مشاوره با پیوند به سوال، جلسه شرح‌حال و پرونده"
      />

      {documentRequirements.length > 0 ? (
        <View style={styles.reqBox} testID="guided-document-requirements">
          <AppText variant="labelMd" weight="semibold" style={styles.rtlText}>
            مدارک پیشنهادی / موردنیاز بر اساس پاسخ‌های شما:
          </AppText>
          <View style={styles.chips}>
            {documentRequirements.map((req, idx) => {
              const label = DOC_TYPE_LABELS[req.document_type] ?? req.document_type;
              const uploadedForDoc = items.some(
                (att) =>
                  att.document_type === req.document_type ||
                  (req.question_id && att.question_id === req.question_id),
              );
              return (
                <Chip
                  key={`${req.document_type}-${idx}`}
                  label={`${label}${req.required ? " (الزامی)" : ""}${uploadedForDoc ? " ✓" : ""}`}
                  variant={
                    uploadedForDoc
                      ? "success"
                      : selectedDocType === req.document_type
                        ? "info"
                        : "warning"
                  }
                  onPress={() =>
                    setManualSelection({
                      docType: req.document_type,
                      questionId: req.question_id,
                      atSeq: focusSeq,
                    })
                  }
                  testID={`doc-requirement-chip-${req.document_type}`}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.chips}>
        {docChoices.map((dt) => (
          <Chip
            key={dt}
            label={DOC_TYPE_LABELS[dt] ?? dt}
            size="sm"
            variant={selectedDocType === dt ? "info" : "neutral"}
            onPress={() =>
              setManualSelection({
                docType: dt,
                questionId: selectedQuestionId,
                atSeq: focusSeq,
              })
            }
          />
        ))}
      </View>

      <View style={styles.webPickerRow}>
        <Button
          title={`انتخاب و بارگذاری فایل از دستگاه (${DOC_TYPE_LABELS[selectedDocType] ?? selectedDocType})`}
          variant="outline"
          size="sm"
          loading={pickingNative}
          disabled={!isOnline || upload.isPending || pickingNative}
          onPress={() => void handleNativeDocumentPick()}
          testID="pick-device-attachment-btn"
        />
        {Platform.OS === "web" ? (
          <>
            <input
              ref={webFileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                void handleWebFileSelected(file);
                e.target.value = "";
              }}
            />
            <Button
              title="انتخاب سریع مرورگر"
              variant="ghost"
              size="sm"
              disabled={!isOnline || upload.isPending}
              onPress={() => webFileInputRef.current?.click()}
              testID="pick-web-attachment-btn"
            />
          </>
        ) : null}
      </View>

      <Input
        label="نام فایل مدرک"
        value={manualFileName}
        onChangeText={(txt) => {
          setManualFileName(txt);
          setManualMimeType(inferMimeFromName(txt));
        }}
        placeholder="مثلاً lab_report.pdf یا prescription.jpg"
        testID="attachment-filename-input"
      />
      <View style={styles.chips}>
        {ALLOWED_MIME_TYPES.map((m) => (
          <Chip
            key={m}
            label={m}
            size="sm"
            variant={manualMimeType === m ? "info" : "neutral"}
            onPress={() => setManualMimeType(m)}
          />
        ))}
      </View>
      <Input
        label="محتوای فایل (Base64)"
        value={manualBase64}
        onChangeText={setManualBase64}
        placeholder="داده کدگذاری‌شده فایل یا از دکمه انتخاب فایل استفاده کنید"
        testID="attachment-base64-input"
      />
      <Button
        title="ثبت و اتصال مدرک به پرونده"
        variant="secondary"
        size="sm"
        loading={upload.isPending}
        disabled={
          !isOnline ||
          manualFileName.trim().length < 3 ||
          manualBase64.trim().length === 0
        }
        onPress={() =>
          upload.mutate({
            fileName: manualFileName.trim(),
            declaredMimeType: manualMimeType,
            contentBase64: manualBase64.trim(),
            questionId: selectedQuestionId,
            documentType: selectedDocType,
          })
        }
        testID="upload-attachment-submit-btn"
      />

      {uploadNotice ? (
        <AppText variant="bodySm" color="success" style={styles.rtlText}>
          {uploadNotice}
        </AppText>
      ) : null}
      {uploadError ? (
        <AppText variant="bodySm" color="error" style={styles.rtlText}>
          {uploadError}
        </AppText>
      ) : null}

      {items.length > 0 ? (
        <View style={styles.list} testID="uploaded-attachments-list">
          <AppText variant="labelMd" style={styles.rtlText}>
            {`فایل‌های ثبت‌شده (${items.length}):`}
          </AppText>
          {items.map((att) => {
            const targetCaseId = asString(att.case_id) ?? caseId ?? "";
            const mimeLabel = att.declared_mime_type ?? att.detected_mime_type ?? "فایل";
            const displayName = att.file_name ?? `مدرک #${att.attachment_id.slice(0, 8)}`;
            const scanSuffix = att.scan_state ? ` [اسکن: ${att.scan_state}]` : "";
            return (
              <Card key={att.attachment_id} variant="flat" padding="sm" style={styles.itemRow}>
                <AppText variant="bodySm" style={styles.rtlText}>
                  {`${displayName} (${DOC_TYPE_LABELS[att.document_type ?? ""] ?? att.document_type ?? "فایل"}) — ${mimeLabel}${scanSuffix}`}
                </AppText>
                {targetCaseId ? (
                  <Button
                    title="مشاهده امن"
                    variant="ghost"
                    size="sm"
                    onPress={() =>
                      navigationRef.navigate(Routes.Consultation.SecureViewer, {
                        caseId: targetCaseId,
                        attachmentId: att.attachment_id,
                        mimeType: mimeLabel,
                      })
                    }
                  />
                ) : null}
              </Card>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { gap: theme.spacing.sm },
    reqBox: { gap: theme.spacing.xs },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: theme.spacing.xs },
    webPickerRow: { alignItems: "flex-end" },
    list: { gap: theme.spacing.xs },
    itemRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    rtlText: { textAlign: "right" },
  });
