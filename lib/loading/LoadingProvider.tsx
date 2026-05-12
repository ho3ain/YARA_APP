import { createContext, PropsWithChildren, useContext, useState } from "react";

import { ActivityIndicator, View } from "react-native";

type LoadingContextType = {
  show: () => void;
  hide: () => void;
};

const LoadingContext = createContext<LoadingContextType | null>(null);

export function LoadingProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(false);

  const show = () => setLoading(true);

  const hide = () => setLoading(false);

  return (
    <LoadingContext.Provider
      value={{
        show,
        hide,
      }}
    >
      {children}

      {loading && (
        <View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(0,0,0,0.3)",
          }}
        >
          <ActivityIndicator size="large" />
        </View>
      )}
    </LoadingContext.Provider>
  );
}

export function useLoading() {
  const context = useContext(LoadingContext);

  if (!context) {
    throw new Error("useLoading must be used inside LoadingProvider");
  }

  return context;
}
