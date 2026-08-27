import React, { useState } from 'react';
import { View, StyleSheet, Pressable, LayoutAnimation } from 'react-native';
import { AppText } from '@/src/components/ui/AppText';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/theme/useAppTheme';

interface FAQItem {
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  { question: "چگونه داروی جدید اضافه کنم؟", answer: "برای اضافه کردن داروی جدید، به تب درمان بروید و روی دکمه افزودن (علامت +) کلیک کنید. سپس می‌توانید داروی خود را جستجو کرده و برنامه مصرف آن را تنظیم نمایید." },
  { question: "چگونه یک یادآور را متوقف کنم؟", answer: "در تب درمان، روی داروی مورد نظر کلیک کنید. در صفحه جزئیات، دکمه 'توقف یادآوری‌ها' را انتخاب کنید." },
  { question: "کد اشتراک‌گذاری پزشک چه مدت اعتبار دارد؟", answer: "کدهای اشتراک‌گذاری پزشک دارای زمان انقضای محدود (معمولاً ۱۰ دقیقه) هستند تا امنیت اطلاعات پزشکی شما حفظ شود." },
  { question: "چگونه استریک (🔥) من محاسبه می‌شود؟", answer: "استریک بر اساس روزهای پیوسته‌ای محاسبه می‌شود که شما تمامی یادآورهای دارویی خود را بدون فراموشی مصرف کرده باشید." },
  { question: "آیا می‌توانم اطلاعاتم را پاک کنم؟", answer: "بله، شما می‌توانید با مراجعه به تنظیمات حساب کاربری، درخواست حذف اطلاعات خود را ثبت کنید." }
];

export function FAQAccordion() {
  const theme = useAppTheme();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleExpand = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(expandedIndex === index ? null : index);
  };

  return (
    <View style={styles.container}>
      <AppText variant="titleMd" weight="bold" style={styles.title}>
        سوالات متداول (FAQ)
      </AppText>
      
      {FAQS.map((faq, index) => {
        const isExpanded = expandedIndex === index;
        return (
          <View key={index} style={[styles.itemContainer, { borderBottomColor: theme.colors.border.secondary }]}>
            <Pressable style={styles.header} onPress={() => toggleExpand(index)}>
              <AppText variant="bodyMd" weight="medium" style={{ flex: 1 }}>{faq.question}</AppText>
              <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={20} color={theme.colors.text.secondary} />
            </Pressable>
            {isExpanded && (
              <View style={styles.content}>
                <AppText variant="bodySm" color="secondary" style={{ lineHeight: 22 }}>{faq.answer}</AppText>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 24,
    marginBottom: 32,
  },
  title: {
    marginBottom: 12,
  },
  itemContainer: {
    borderBottomWidth: 1,
  },
  header: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  content: {
    paddingBottom: 16,
    paddingRight: 8,
  }
});
