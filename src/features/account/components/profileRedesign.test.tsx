import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { ProfileIdentityCard } from "./ProfileIdentityCard";
import { ProfileEntryRow } from "./ProfileEntryRow";
import type { ProfileIdentity } from "../hooks/useProfileIdentity";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/components/ui/AppIcon", () => {
  const R = require("react"); const { Text } = require("react-native");
  return { AppIcon: ({ name }: { name: string }) => R.createElement(Text, { testID: `icon-${name}` }) };
});
const identity: ProfileIdentity = {
  displayName: "سارا محمدی", nickname: null, email: "sara@example.com", roleLabel: "بیمار", role: "patient",
  editTarget: "patient", createTarget: null, completion: null, memberSince: null,
  avatar: { display_name: "سارا محمدی", profile_picture_url: null, avatar_color: null, avatar_icon: null, is_self: true },
};

describe("profile identity and compact doors", () => {
  it.each([lightTheme, darkTheme])("keeps identity and avatar actions separate in each theme", (theme) => {
    mockTheme = theme;
    const open = jest.fn(); const avatar = jest.fn();
    const { getByLabelText, getByText } = render(<ProfileIdentityCard identity={identity} onOpen={open} onAvatarChange={avatar} />);
    expect(getByText("سارا محمدی")).toBeTruthy();
    expect(getByText("sara@example.com")).toBeTruthy();
    fireEvent.press(getByLabelText("تغییر آواتار"));
    fireEvent.press(getByLabelText("مشاهده اطلاعات حساب"));
    expect(avatar).toHaveBeenCalledTimes(1); expect(open).toHaveBeenCalledTimes(1);
  });
  it("does not display an invented identifier when no email is available", () => {
    const { queryByText } = render(<ProfileIdentityCard identity={{ ...identity, email: "" }} onOpen={() => {}} />);
    expect(queryByText("sara@example.com")).toBeNull();
  });
  it("uses a compact one-line row with the requested right-hand chevron", () => {
    const open = jest.fn();
    const { getByLabelText, getByText, queryByText, getByTestId } = render(<ProfileEntryRow compact icon="Users" title="مراقبان من" subtitle="نباید نمایش یابد" onPress={open} />);
    const row = getByLabelText("مراقبان من");
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe("row-reverse");
    expect(getByText("مراقبان من")).toBeTruthy();
    expect(queryByText("نباید نمایش یابد")).toBeNull();
    expect(getByTestId("icon-ChevronRight")).toBeTruthy();
    fireEvent.press(row); expect(open).toHaveBeenCalledTimes(1);
  });
});
