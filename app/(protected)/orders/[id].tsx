import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

export default function OrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 24 }}>Order Details</Text>
      <Text>Order ID: {id}</Text>
    </View>
  );
}
