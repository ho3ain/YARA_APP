import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import Toast from "react-native-toast-message";

import { lightTheme } from "@/src/theme/light";
import { contentApi } from "@/src/lib/api/endpoints/content";
import { ContentFeedbackPanel } from "./ContentFeedbackPanel";
import { ContentSaveButton } from "./ContentSaveButton";
import { createContentTestQueryClient } from "../testing/contentTestClient";

jest.mock("@/src/lib/api/endpoints/content", () => {
  const actual = jest.requireActual("@/src/lib/api/endpoints/content");
  return {
    ...actual,
    contentApi: {
      save: jest.fn(),
      unsave: jest.fn(),
      hide: jest.fn(),
      lessLike: jest.fn(),
      feedback: jest.fn(),
      recordImpression: jest.fn(),
      recordInteraction: jest.fn(),
    },
  };
});
jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));
// `uuid` ships ESM only, which the app's `transformIgnorePatterns` deliberately does not
// compile; the mutation hooks import it to mint an `Idempotency-Key`, so it is stubbed with
// a fixed value — the tests then assert a key was passed, not that it was random.
jest.mock("uuid", () => ({ v4: () => "test-idempotency-key" }));

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const api = contentApi as unknown as Record<"save" | "unsave" | "feedback" | "hide" | "lessLike", jest.Mock>;

function renderWithClient(ui: React.ReactElement) {
  const queryClient = createContentTestQueryClient();
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
});

/**
 * Save and feedback are the two places where a mobile UI can most easily lie: a heart that
 * filled in locally, or a "thanks" after a rejected request. Both are tested against a mocked
 * transport so the failure path is observable, not just the happy one.
 */
describe("ContentSaveButton", () => {
  it("is inert when the backend says this reader may not save", () => {
    renderWithClient(<ContentSaveButton articleId="a-1" saved={false} canSave={false} canUnsave={false} size="inline" />);
    fireEvent.press(screen.getByLabelText("ذخیرهٔ مقاله"));
    expect(api.save).not.toHaveBeenCalled();
  });

  it("calls the save route once, with an idempotency key", async () => {
    api.save.mockResolvedValueOnce({ id: "p-1" });
    renderWithClient(<ContentSaveButton articleId="a-1" saved={false} canSave canUnsave={false} size="inline" />);
    fireEvent.press(screen.getByLabelText("ذخیرهٔ مقاله"));
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
    const [articleId, key] = api.save.mock.calls[0] ?? [];
    expect(articleId).toBe("a-1");
    expect(key).toBe("test-idempotency-key");
  });

  it("unsaves through the unsave route when the server says it is saved", async () => {
    api.unsave.mockResolvedValueOnce({ removed: 1 });
    renderWithClient(<ContentSaveButton articleId="a-1" saved canSave={false} canUnsave size="inline" />);
    fireEvent.press(screen.getByLabelText("ذخیره شده"));
    await waitFor(() => expect(api.unsave).toHaveBeenCalledWith("a-1", "test-idempotency-key"));
  });

  it("tells the reader in Persian when the request failed", async () => {
    const { SalamatError } = jest.requireActual("@/src/lib/api/errors");
    api.save.mockRejectedValueOnce(new SalamatError("INTERNAL_ERROR", "boom", 500));
    renderWithClient(<ContentSaveButton articleId="a-1" saved={false} canSave canUnsave={false} size="inline" />);
    fireEvent.press(screen.getByLabelText("ذخیرهٔ مقاله"));
    await waitFor(() => expect(Toast.show).toHaveBeenCalled());
    const payload = (Toast.show as jest.Mock).mock.calls[0]?.[0] as { type: string; text1: string };
    expect(payload.type).toBe("error");
    // No status code, no path, no stack in the reader's sentence.
    expect(payload.text1).not.toMatch(/500|boom|content\//);
  });
});

describe("ContentFeedbackPanel", () => {
  it("renders nothing when feedback is not allowed for this reader", () => {
    const { toJSON } = renderWithClient(<ContentFeedbackPanel articleId="a-1" canGiveFeedback={false} />);
    expect(JSON.stringify(toJSON())).toBe("null");
  });

  it("offers exactly the five answers the DTO accepts", () => {
    renderWithClient(<ContentFeedbackPanel articleId="a-1" canGiveFeedback />);
    for (const label of ["مفید بود", "مفید نبود", "خیلی طولانی بود", "خیلی ساده بود", "برای من جالب نبود"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    // A free-text box would send prose to a route documented for a short reason code.
    expect(screen.queryByPlaceholderText(/./)).toBeNull();
  });

  it("records one choice and then closes the row", async () => {
    api.feedback.mockResolvedValueOnce({ id: "p-1" });
    renderWithClient(<ContentFeedbackPanel articleId="a-1" canGiveFeedback />);
    fireEvent.press(screen.getByText("مفید بود"));
    await waitFor(() => expect(api.feedback).toHaveBeenCalledWith("a-1", "HELPFUL", expect.any(String)));
    expect(await screen.findByText("بازخورد شما ثبت شد. این بازخورد در انتخاب‌های بعدی شما اثر می‌گذارد.")).toBeTruthy();

    fireEvent.press(screen.getByText("مفید نبود"));
    expect(api.feedback).toHaveBeenCalledTimes(1);
  });

  it("does not claim success when the server refused", async () => {
    const { SalamatError } = jest.requireActual("@/src/lib/api/errors");
    api.feedback.mockRejectedValueOnce(new SalamatError("INTERNAL_ERROR", "boom", 500));
    renderWithClient(<ContentFeedbackPanel articleId="a-1" canGiveFeedback />);
    fireEvent.press(screen.getByText("مفید بود"));
    await waitFor(() => expect(Toast.show).toHaveBeenCalled());
    expect(screen.queryByText(/بازخورد شما ثبت شد/)).toBeNull();
  });
});
