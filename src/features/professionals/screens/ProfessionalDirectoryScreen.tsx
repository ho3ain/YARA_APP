import React, { useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AppText } from "@/src/components/ui/AppText";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { Chip } from "@/src/components/ui/Chip";
import { Screen } from "@/src/components/layout/Screen";
import { Header } from "@/src/components/layout/Header";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { Routes } from "@/src/navigation/routes";
import type { ProfessionalsStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { useProfessionalDirectory } from "../hooks";
import { ProfessionalAvatar } from "../components/ProfessionalAvatar";
import type { DirectoryFilters, ProfessionalRole } from "../types";

type Props = NativeStackScreenProps<
  ProfessionalsStackParamList,
  typeof Routes.Professionals.Directory
>;
export function ProfessionalDirectoryScreen(props: Props) {
  const role =
    props.route.params?.role === "pharmacist" ? "pharmacist" : "doctor";
  const area =
    typeof props.route.params?.specialty === "string"
      ? props.route.params.specialty.slice(0, 80)
      : "";
  // A changed route is a new search context; reset via identity, not an effect.
  return <ProfessionalDirectoryBody key={`${role}:${area}`} {...props} />;
}
function ProfessionalDirectoryBody({ route, navigation }: Props) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const role: ProfessionalRole =
    route.params?.role === "pharmacist" ? "pharmacist" : "doctor";
  const initialArea =
    typeof route.params?.specialty === "string"
      ? route.params.specialty.slice(0, 80)
      : "";
  const [q, setQ] = useState("");
  const [specialty, setSpecialty] = useState(initialArea);
  const [city, setCity] = useState("");
  const [filters, setFilters] = useState<DirectoryFilters>({
    role,
    specialty: initialArea || undefined,
  });

  const query = useProfessionalDirectory(filters);
  const items = Array.from(
    new Map(
      (query.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [
        item.id,
        item,
      ]),
    ).values(),
  );
  const apply = () =>
    setFilters({
      role: filters.role,
      q: q.trim() || undefined,
      specialty: specialty.trim() || undefined,
      city: city.trim() || undefined,
    });
  const clear = () => {
    setQ("");
    setSpecialty("");
    setCity("");
    setFilters({ role: filters.role });
  };
  return (
    <Screen contentPadding={0} edges={["top"]}>
      <Header
        title={filters.role === "doctor" ? "پزشکان یارا" : "داروسازان یارا"}
        align="center"
        showBack
        onBackPress={() => navigation.goBack()}
      />
      <FlatList
        testID="professional-directory-list"
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={theme.colors.health.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.filters}>
            <View style={styles.tags}>
              {(
                [
                  ["doctor", "پزشکان"],
                  ["pharmacist", "داروسازان"],
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  title={label}
                  variant={filters.role === value ? "secondary" : "ghost"}
                  accessibilityState={{ selected: filters.role === value }}
                  onPress={() => {
                    clear();
                    setFilters({ role: value });
                  }}
                  style={styles.roleButton}
                />
              ))}
            </View>
            <AppText variant="bodySm" color="secondary" align="right">
              معرفی حرفه‌ای متخصصان را ببینید و با سوابق و حوزهٔ فعالیتشان آشنا
              شوید.
            </AppText>
            <Input
              label="نام یا عنوان حرفه‌ای"
              placeholder="جست‌وجوی متخصص"
              value={q}
              onChangeText={setQ}
              maxLength={100}
              onSubmitEditing={apply}
              returnKeyType="search"
              containerStyle={styles.input}
            />
            <View style={styles.filterRow}>
              <Input
                label="حوزهٔ فعالیت"
                placeholder="مثلاً قلب"
                value={specialty}
                maxLength={80}
                onChangeText={setSpecialty}
                onSubmitEditing={apply}
                containerStyle={styles.filterInput}
              />
              <Input
                label="شهر"
                value={city}
                maxLength={100}
                onChangeText={setCity}
                onSubmitEditing={apply}
                containerStyle={styles.filterInput}
              />
            </View>
            <View style={styles.tags}>
              <Button
                title="نمایش نتایج"
                variant="outline"
                leftIcon="Search"
                onPress={apply}
              />
              <Button
                title="پاک‌کردن فیلترها"
                variant="ghost"
                onPress={clear}
              />
            </View>
            {query.data ? (
              <AppText
                variant="captionMd"
                color="secondary"
                align="right"
              >{`${new Intl.NumberFormat("fa-IR").format(query.data.pages[0].total)} پروفایل منتشرشده`}</AppText>
            ) : null}
            {query.isRefetching ? <StaleIndicator /> : null}
          </View>
        }
        ItemSeparatorComponent={() => (
          <View style={{ height: theme.spacing.sm }} />
        )}
        renderItem={({ item }) => (
          <Card
            variant="outlined"
            interactive
            onPress={() =>
              navigation.push(Routes.Professionals.Profile, {
                profileId: item.id,
              })
            }
            accessibilityLabel={`مشاهدهٔ پروفایل ${item.display_name}`}
            style={styles.person}
            testID={`professional-row-${item.id}`}
          >
            <ProfessionalAvatar profile={item} />
            <View style={styles.personBody}>
              <AppText variant="bodyMd" weight="semibold" align="right">
                {item.display_name}
              </AppText>
              <AppText
                variant="bodySm"
                color="secondary"
                align="right"
                numberOfLines={2}
              >
                {item.headline || (item.role === "doctor" ? "پزشک" : "داروساز")}
              </AppText>
              {item.city ? (
                <AppText variant="captionMd" color="secondary" align="right">
                  {item.city}
                </AppText>
              ) : null}
              <View style={styles.tags}>
                <Chip
                  label={item.role === "doctor" ? "پزشک متخصص" : "داروساز"}
                  variant="neutral"
                  size="sm"
                />
              </View>
            </View>
            <AppIcon
              name="ChevronLeft"
              size={theme.icons.sm}
              color={theme.colors.text.secondary}
            />
          </Card>
        )}
        ListEmptyComponent={
          query.isPending ? (
            <LoadingState message="دریافت فهرست متخصصان…" />
          ) : query.isError ? (
            <ErrorState
              message="فهرست متخصصان دریافت نشد."
              onRetry={() => void query.refetch()}
              retryLabel="تلاش مجدد"
            />
          ) : (
            <EmptyState
              icon="Users"
              title="هنوز متخصصی در این فهرست نیست"
              message="ممکن است پروفایلی در این حوزه منتشر نشده باشد. فیلترها را تغییر دهید یا بعداً دوباره سر بزنید."
              actionLabel="حذف فیلترها"
              onAction={clear}
            />
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {query.isError && items.length > 0 ? (
              <ErrorState
                message="به‌روزرسانی فهرست انجام نشد."
                onRetry={() => void query.refetch()}
              />
            ) : null}
            {query.hasNextPage ? (
              <Button
                title="نمایش بیشتر"
                variant="outline"
                loading={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
              />
            ) : null}
            <AppText variant="captionMd" color="secondary" align="right">
              حوزه‌های فعالیت و سوابق توسط صاحب پروفایل نوشته شده‌اند؛ تأیید
              هویت به معنی تأیید همهٔ ادعاهای رزومه نیست.
            </AppText>
          </View>
        }
      />
    </Screen>
  );
}
const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    content: {
      width: "100%",
      maxWidth: 840,
      alignSelf: "center",
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["6xl"],
    },
    filters: { gap: theme.spacing.md, paddingBottom: theme.spacing.lg },
    tags: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: theme.spacing.xs,
    },
    roleButton: { flex: 1 },
    input: { marginBottom: 0 },
    filterRow: { flexDirection: "row-reverse", gap: theme.spacing.sm },
    filterInput: { flex: 1, minWidth: 0, marginBottom: 0 },
    person: {
      flexDirection: "row-reverse",
      gap: theme.spacing.md,
      alignItems: "center",
    },
    personBody: { flex: 1, gap: theme.spacing.xs },
    footer: { paddingTop: theme.spacing.lg, gap: theme.spacing.md },
  });
