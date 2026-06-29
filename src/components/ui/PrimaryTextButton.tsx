import React from "react";
import { TextButton } from "./TextButton";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function PrimaryTextButton(props: Props) {
  return <TextButton {...props} variant="primary" />;
}
