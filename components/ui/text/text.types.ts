export type TextVariant = "title" | "subtitle" | "body" | "caption";

export interface AppTextProps {
  children: React.ReactNode;

  variant?: TextVariant;

  color?: string;
}
