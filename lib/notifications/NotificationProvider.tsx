import { PropsWithChildren } from "react";

import Toast from "react-native-toast-message";

export function NotificationProvider({ children }: PropsWithChildren) {
  return (
    <>
      {children}

      <Toast />
    </>
  );
}
