import React, { PropsWithChildren } from "react";

import { ErrorBoundary as ReactErrorBoundary } from "react-error-boundary";

import { Text, View } from "react-native";

function ErrorFallback({
  error,
}: {
  error: Error;
}) {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
      }}
    >
      <Text
        style={{
          fontSize: 18,
          fontWeight: "600",
          marginBottom: 8,
        }}
      >
        Something went wrong
      </Text>

      <Text>{error?.message}</Text>
    </View>
  );
}

export default function ErrorBoundary({
  children,
}: PropsWithChildren) {
  return (
    <ReactErrorBoundary FallbackComponent={ErrorFallback}>
      {children}
    </ReactErrorBoundary>
  );
}
