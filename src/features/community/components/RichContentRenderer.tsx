import React from "react";
import { View, StyleSheet, Image, Pressable, Linking } from "react-native";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

export interface RichBlock {
  type: string;
  level?: number;
  text?: string;
  c?: Array<{ t: string; v?: string; c?: any[]; href?: string }>;
  src?: string;
  alt?: string;
  caption?: string | null;
  kind?: 'note' | 'tip' | 'warning' | 'evidence' | null;
  paragraphs?: Array<Array<{ t: string; v?: string; c?: any[] }>>;
  ordered?: boolean;
  items?: Array<{ c: Array<{ t: string; v?: string }> }>;
  code?: string;
  referenceId?: string;
  citationIndex?: number;
  title?: string;
  doi?: string | null;
  url?: string | null;
}

export interface ScientificReferenceItem {
  id: string;
  citationIndex: number;
  title: string;
  journal?: string;
  year?: number;
  doi?: string;
  pmid?: string;
  url?: string;
  evidenceType?: string;
}

interface Props {
  blocks?: RichBlock[] | null;
  rawText?: string;
  references?: ScientificReferenceItem[] | null;
}

export function RichContentRenderer({ blocks, rawText, references }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);

  // If no structured blocks, parse simple markdown-like lines
  if (!blocks || blocks.length === 0) {
    if (!rawText) return null;
    const lines = rawText.split('\n');
    return (
      <View style={styles.container}>
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <View key={idx} style={{ height: 8 }} />;
          if (trimmed.startsWith('## ')) {
            return (
              <AppText key={idx} variant="headingMd" weight="bold" color="primary" align="right" style={styles.h2Heading}>
                {trimmed.replace(/^##\s+/, '')}
              </AppText>
            );
          }
          if (trimmed.startsWith('### ')) {
            return (
              <AppText key={idx} variant="labelLg" weight="bold" color="primary" align="right" style={styles.h3Heading}>
                {trimmed.replace(/^###\s+/, '')}
              </AppText>
            );
          }
          if (trimmed.startsWith('> [!WARNING]') || trimmed.startsWith('> [!NOTE]')) {
            const isWarn = trimmed.includes('WARNING');
            return (
              <View
                key={idx}
                style={[
                  styles.calloutBox,
                  {
                    backgroundColor: isWarn ? theme.colors.status.warningSoft || '#fef3c7' : theme.colors.background.tinted,
                    borderRightColor: isWarn ? theme.colors.status.warning : theme.colors.action.primary,
                  },
                ]}
              >
                <AppText variant="captionMd" weight="bold" style={{ color: isWarn ? '#b45309' : theme.colors.action.primary, marginBottom: 4 }}>
                  {isWarn ? 'هشدار بالینی مهم' : 'نکته مراقبت سلامت'}
                </AppText>
                <AppText variant="bodySm" color="primary" align="right">
                  {trimmed.replace(/^>\s*\[!(WARNING|NOTE)\]\s*/, '')}
                </AppText>
              </View>
            );
          }
          return (
            <AppText key={idx} variant="bodyMd" color="primary" align="right" style={styles.paragraphText}>
              {trimmed}
            </AppText>
          );
        })}
      </View>
    );
  }

  // Structured Block AST Rendering
  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            const isH2 = block.level === 2;
            return (
              <AppText
                key={idx}
                variant={isH2 ? 'headingMd' : 'labelLg'}
                weight="bold"
                color="primary"
                align="right"
                style={isH2 ? styles.h2Heading : styles.h3Heading}
              >
                {block.text || ''}
              </AppText>
            );
          }

          case 'paragraph': {
            const textContent = (block.c || []).map((inl) => inl.v || '').join('');
            return (
              <AppText key={idx} variant="bodyMd" color="primary" align="right" style={styles.paragraphText}>
                {textContent}
              </AppText>
            );
          }

          case 'quote': {
            const kind = block.kind || 'note';
            const isWarn = kind === 'warning';
            const quoteContent = (block.paragraphs || [])
              .map((p) => p.map((inl) => inl.v || '').join(''))
              .join('\n');
            return (
              <View
                key={idx}
                style={[
                  styles.calloutBox,
                  {
                    backgroundColor: isWarn ? '#fef3c7' : theme.colors.background.tinted,
                    borderRightColor: isWarn ? '#f59e0b' : theme.colors.action.primary,
                  },
                ]}
              >
                <AppText variant="captionMd" weight="bold" style={{ color: isWarn ? '#b45309' : theme.colors.action.primary, marginBottom: 4 }}>
                  {isWarn ? 'هشدار بالینی مهم' : 'نکته مراقبت سلامت'}
                </AppText>
                <AppText variant="bodySm" color="primary" align="right">
                  {quoteContent}
                </AppText>
              </View>
            );
          }

          case 'image': {
            return (
              <View key={idx} style={styles.imageBlockWrap}>
                <Image
                  source={{ uri: block.src }}
                  style={styles.blockImage}
                  resizeMode="cover"
                />
                {block.caption ? (
                  <AppText variant="captionSm" color="secondary" align="center" style={{ marginTop: 6 }}>
                    {block.caption}
                  </AppText>
                ) : null}
              </View>
            );
          }

          case 'list': {
            return (
              <View key={idx} style={styles.listWrap}>
                {(block.items || []).map((item, itemIdx) => {
                  const itemText = (item.c || []).map((inl) => inl.v || '').join('');
                  return (
                    <View key={itemIdx} style={styles.listItemRow}>
                      <AppText variant="bodySm" color="secondary" style={styles.bulletDot}>
                        {block.ordered ? `${toPersianDigits(itemIdx + 1)}.` : '•'}
                      </AppText>
                      <AppText variant="bodyMd" color="primary" align="right" style={{ flex: 1 }}>
                        {itemText}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            );
          }

          default:
            return null;
        }
      })}

      {/* References Section */}
      {references && references.length > 0 && (
        <View style={[styles.referencesCard, { backgroundColor: theme.colors.background.surface, borderColor: theme.colors.border.secondary }]}>
          <View style={styles.referencesHeader}>
            <AppIcon name="BookOpen" size={18} color={theme.colors.action.primary} />
            <AppText variant="labelLg" weight="bold" color="primary">
              منابع و شواهد علمی مقاله ({toPersianDigits(references.length)})
            </AppText>
          </View>
          {references.map((ref, rIdx) => (
            <View key={ref.id || rIdx} style={styles.refItemRow}>
              <AppText variant="captionSm" weight="bold" style={{ color: theme.colors.action.primary }}>
                [{toPersianDigits(ref.citationIndex || rIdx + 1)}]
              </AppText>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodySm" color="primary" align="right">
                  {ref.title}
                </AppText>
                <AppText variant="captionSm" color="secondary" align="right">
                  {ref.journal} ({toPersianDigits(ref.year || 2023)}) {ref.doi ? `• DOI: ${ref.doi}` : ''}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      gap: 12,
    },
    h2Heading: {
      marginTop: 14,
      marginBottom: 4,
      lineHeight: 28,
    },
    h3Heading: {
      marginTop: 10,
      marginBottom: 2,
      lineHeight: 24,
    },
    paragraphText: {
      lineHeight: 26,
    },
    calloutBox: {
      padding: 14,
      borderRadius: 12,
      borderRightWidth: 4,
      marginVertical: 6,
    },
    imageBlockWrap: {
      marginVertical: 8,
      borderRadius: 14,
      overflow: 'hidden',
    },
    blockImage: {
      width: '100%',
      height: 200,
      borderRadius: 12,
    },
    listWrap: {
      gap: 6,
      marginVertical: 4,
    },
    listItemRow: {
      flexDirection: 'row-reverse',
      alignItems: 'flex-start',
      gap: 8,
    },
    bulletDot: {
      fontSize: 16,
      lineHeight: 24,
    },
    referencesCard: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 16,
      gap: 12,
      marginTop: 16,
    },
    referencesHeader: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
    },
    refItemRow: {
      flexDirection: 'row-reverse',
      alignItems: 'flex-start',
      gap: 8,
      paddingVertical: 6,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.border.secondary,
    },
  });
