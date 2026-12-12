import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { CareRecipientSelector, CareRecipient } from "./CareRecipientSelector";
import { lightTheme as mockTheme } from "@/src/theme/light";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("CareRecipientSelector", () => {
  const mockRecipients: CareRecipient[] = [
    {
      id: "me",
      name: "سارا محمدی",
      avatarColor: mockTheme.colors.action.primarySoft,
      isMe: true,
    },
    {
      id: "conn-1",
      connectionId: "conn-1",
      name: "علی محمدی",
      avatarColor: mockTheme.colors.action.primarySoft,
      boxBgColor: "#E0F2FE",
      isConnected: true,
      isMe: false,
    },
    {
      id: "conn-2",
      connectionId: "conn-2",
      name: "مریم رضایی",
      avatarColor: mockTheme.colors.action.primarySoft,
      boxBgColor: "#FEF3C7",
      isConnected: true,
      isMe: false,
    },
  ];

  it("renders distinct recipients with unique keys and titles", () => {
    const onSelect = jest.fn();
    render(
      <CareRecipientSelector
        recipients={mockRecipients}
        selectedRecipientId="conn-1"
        onSelectRecipient={onSelect}
        onAddRecipientPress={jest.fn()}
      />
    );

    expect(screen.getByText("سارا محمدی (خودم)")).toBeTruthy();
    expect(screen.getByText("علی محمدی")).toBeTruthy();
    expect(screen.getByText("مریم رضایی")).toBeTruthy();
  });

  it("renders trailing badge next to radio button with همراه text for connected companions", () => {
    render(
      <CareRecipientSelector
        recipients={mockRecipients}
        selectedRecipientId="conn-1"
        onSelectRecipient={jest.fn()}
        onAddRecipientPress={jest.fn()}
      />
    );

    const badges = screen.getAllByText("همراه");
    expect(badges.length).toBe(2); // for conn-1 and conn-2
  });

  it("allows selecting a specific companion without selecting others", () => {
    const onSelect = jest.fn();
    render(
      <CareRecipientSelector
        recipients={mockRecipients}
        selectedRecipientId="conn-1"
        onSelectRecipient={onSelect}
        onAddRecipientPress={jest.fn()}
      />
    );

    fireEvent.press(screen.getByText("مریم رضایی"));
    expect(onSelect).toHaveBeenCalledWith("conn-2");
  });
});
