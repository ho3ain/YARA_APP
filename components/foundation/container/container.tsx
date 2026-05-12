import { View } from "react-native";

import { styles } from "./container.style";
import { ContainerProps } from "./container.types";

export function Container({ children }: ContainerProps) {
  return <View style={styles.container}>{children}</View>;
}
