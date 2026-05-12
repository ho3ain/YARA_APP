import { ReactNode } from "react";

export interface RowProps {
  children: ReactNode;
  spacing?: number;
  align?: "center" | "flex-start" | "flex-end";
  justify?: "space-between" | "center" | "flex-start" | "flex-end";
}
